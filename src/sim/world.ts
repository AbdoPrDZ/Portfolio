import type RAPIER from "@dimforge/rapier3d-compat";
import { loadPhysics } from "./physics.ts";
import { STEP } from "./loop.ts";
import type { Vec3 } from "./space.ts";

/** What something is, for everything that can bump into it. */
export const KINDS = [
  "ground",
  "wall",
  "stairs",
  "door",
  /** Stops people but not the camera: rails, exhibits, furniture. */
  "barrier",
  "visitor",
  "robot",
  "sensor",
] as const;
export type Kind = (typeof KINDS)[number];

/** A box that does not move. Walls, floors and ramps are all boxes, and are drawn from the same list. */
export type Solid = {
  kind: Kind;
  /** Its middle. */
  at: Vec3;
  size: Vec3;
  heading?: number;
  /** Leans it around its own x axis, for ramps. A positive angle makes the far end (+z) go down. */
  slope?: number;
  /** Only stops people. Something else is drawn in its place, such as steps on a ramp. */
  unseen?: boolean;
};

const bit = (kinds: readonly Kind[]) =>
  kinds.reduce((bits, kind) => bits | (1 << KINDS.indexOf(kind)), 0);
const groups = (is: readonly Kind[], meets: readonly Kind[]) => (bit(is) << 16) | bit(meets);

/** What stops a person. The robot is not in it: a visitor can walk through a robot. */
const SOLID: Kind[] = ["ground", "wall", "stairs", "door", "barrier"];
/** What hides the visitor from the camera. */
export const OPAQUE: Kind[] = ["ground", "wall", "stairs"];

const UPRIGHT = { x: 0, y: 0, z: 0, w: 1 };
const query = (meets: readonly Kind[]) => groups(["sensor"], meets);

function rotation({ heading = 0, slope = 0 }: Solid) {
  const [sy, cy] = [Math.sin(heading / 2), Math.cos(heading / 2)];
  const [sx, cx] = [Math.sin(slope / 2), Math.cos(slope / 2)];
  return { x: cy * sx, y: sy * cx, z: -sy * sx, w: cy * cx };
}

/** A plank from one place to another, of which the upper side joins both. Used for ramps and stairs. */
export function ramp(from: Vec3, to: Vec3, width: number, kind: Kind = "stairs"): Solid {
  const thick = 0.3;
  const run = Math.hypot(to.x - from.x, to.z - from.z);
  const length = Math.hypot(run, to.y - from.y);
  const heading = Math.atan2(to.x - from.x, to.z - from.z);
  const slope = -Math.atan2(to.y - from.y, run);
  // The middle lies half the thickness under the surface, at a right angle to it.
  const under = thick / 2;
  return {
    kind,
    at: {
      x: (from.x + to.x) / 2 - under * Math.sin(slope) * Math.sin(heading),
      y: (from.y + to.y) / 2 - under * Math.cos(slope),
      z: (from.z + to.z) / 2 - under * Math.sin(slope) * Math.cos(heading),
    },
    size: { x: width, y: thick, z: length },
    heading,
    slope,
  };
}

/** The ground of the city. It is not a solid: everybody asks for its height at their place. */
export type Land = {
  height: (x: number, z: number) => number;
  /** The direction in which it faces. */
  normal: (x: number, z: number) => Vec3;
  /** How deep the water is. */
  water: (x: number, z: number) => number;
};

export type World = Awaited<ReturnType<typeof createWorld>>;
export type Collider = RAPIER.Collider;
export type Shape = RAPIER.Shape;
export type Hit = { distance: number; normal: Vec3; at: Vec3 };

/** The camera looks at the ground this often along its way, in metres. */
const LOOKS = 0.35;

export async function createWorld(land: Land | null = null) {
  const physics = await loadPhysics();
  const world = new physics.World({ x: 0, y: 0, z: 0 });
  world.timestep = STEP;

  /** Something is not where it was in the last step. */
  let changed = true;

  const create = (solid: Solid) => {
    changed = true;
    return world.createCollider(
      physics.ColliderDesc.cuboid(solid.size.x / 2, solid.size.y / 2, solid.size.z / 2)
        .setTranslation(solid.at.x, solid.at.y, solid.at.z)
        .setRotation(rotation(solid))
        .setCollisionGroups(groups([solid.kind], [...KINDS])),
    );
  };
  const remove = (collider: Collider) => {
    changed = true;
    world.removeCollider(collider, false);
  };

  return {
    physics,
    raw: world,
    land,

    /** Adds things that belong together. The answer removes them again. */
    add(solids: Solid[]) {
      const colliders = solids.map(create);
      return () => {
        for (const collider of colliders) remove(collider);
      };
    },

    /** Something that will move or disappear, such as a door. */
    addMoving: create,
    remove,
    move(collider: Collider, to: Vec3, heading?: number) {
      changed = true;
      collider.setTranslation(to);
      if (heading !== undefined)
        collider.setRotation({ x: 0, y: Math.sin(heading / 2), z: 0, w: Math.cos(heading / 2) });
    },
    /** Whether it stops people. */
    enable(collider: Collider, on: boolean) {
      if (collider.isEnabled() === on) return;
      changed = true;
      collider.setEnabled(on);
    },

    /**
     * Everything that was added or moved can be found only after a step. Nothing here moves by itself, so there
     * is work only after a change: with a whole city that is 1.5 ms less in most steps.
     */
    step() {
      if (changed) world.step();
      changed = false;
    },

    /**
     * Moves a shape in a straight line until it touches something. The answer is how far it came, and the
     * direction in which the thing it touched faces.
     */
    cast(shape: Shape, from: Vec3, by: Vec3, meets = SOLID): Hit | null {
      const distance = Math.hypot(by.x, by.y, by.z);
      if (distance === 0) return null;
      const towards = { x: by.x / distance, y: by.y / distance, z: by.z / distance };
      const hit = world.castShape(
        from,
        UPRIGHT,
        towards,
        shape,
        0,
        distance,
        false,
        undefined,
        query(meets),
      );
      return (
        hit && { distance: hit.time_of_impact, normal: { ...hit.normal1 }, at: { ...hit.witness1 } }
      );
    },

    /** Like `cast` for a ball, and it stops at the ground of the city as well. Only for the camera. */
    sight(ball: Shape, size: number, from: Vec3, by: Vec3, meets: Kind[]): number | null {
      const long = Math.hypot(by.x, by.y, by.z);
      const free = this.cast(ball, from, by, meets)?.distance ?? null;
      if (!land || long === 0) return free;
      const end = free ?? long;
      for (let far = LOOKS; far < end + LOOKS; far += LOOKS) {
        const part = Math.min(far, end) / long;
        const [x, y, z] = [from.x + by.x * part, from.y + by.y * part, from.z + by.z * part];
        // The eye stays over the water too.
        if (y < land.height(x, z) + land.water(x, z) + size)
          return Math.max(0, Math.min(far, end) - LOOKS);
      }
      return free;
    },

    /** The direction in which the surface under a place faces. */
    surface(from: Vec3, depth: number): Vec3 | null {
      const ray = new physics.Ray(from, { x: 0, y: -1, z: 0 });
      const hit = world.castRayAndGetNormal(ray, depth, true, undefined, query(SOLID));
      return hit && { ...hit.normal };
    },

    /** The shortest way out for a shape that is inside something, for example a door that closed on it. */
    wayOut(shape: Shape, at: Vec3): Vec3 | null {
      let out: Vec3 | null = null;
      world.intersectionsWithShape(
        at,
        UPRIGHT,
        shape,
        (collider) => {
          const contact = collider.contactShape(shape, at, UPRIGHT, 0);
          if (contact && contact.distance < -0.001) {
            const { x, y, z } = contact.normal1;
            out = { x: -x * contact.distance, y: -y * contact.distance, z: -z * contact.distance };
          }
          return !out;
        },
        undefined,
        query(SOLID),
      );
      return out;
    },

    isFree(shape: Shape, at: Vec3) {
      return !world.intersectionWithShape(at, UPRIGHT, shape, undefined, query(SOLID));
    },

    ball: (radius: number): Shape => new physics.Ball(radius),
    /** An upright shape with round ends. */
    capsule: (radius: number, height: number): Shape =>
      new physics.Capsule(height / 2 - radius, radius),

    dispose: () => world.free(),
  };
}
