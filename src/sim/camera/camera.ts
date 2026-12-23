import { clamp, direction, ease, mixVec, place, turnBetween, vec, type Vec3 } from "../space.ts";
import { OPAQUE, type World } from "../world.ts";

/**
 * How the visitor looks around: angles in radians, and steps of the wheel. `byHand` means that the mouse turns the
 * view all the time: then it never turns by itself while they walk.
 */
export type Look = { turn: number; tilt: number; zoom: number; byHand?: boolean };
export const NO_LOOK: Look = { turn: 0, tilt: 0, zoom: 0 };

export type CameraMode = "outdoors" | "indoors" | "cabin" | "car";
const MODES = {
  outdoors: { distance: 5.2, height: 1.6, nearest: 2.2, furthest: 11 },
  indoors: { distance: 3.4, height: 1.7, nearest: 1.4, furthest: 5.5 },
  /** So near that the doors of an elevator can close behind it. */
  cabin: { distance: 1.05, height: 1.85, nearest: 0.8, furthest: 1.1 },
  /** Behind the car, over its roof. */
  car: { distance: 9.4, height: 1.9, nearest: 5, furthest: 18 },
} as const;

const TILT = { lowest: -0.45, highest: 1.25 };
/** The camera keeps this distance to walls, so it never looks inside one. */
const SKIN = 0.22;
/** After looking around by hand, the camera waits this long before it follows again. */
const PATIENCE = 1.6;

/** The part of the screen that a panel covers, from 0 to 1, and the shape of the screen. */
export type Screen = { aspect: number; right: number; bottom: number };
export const FOV = 55;
/** With a boost the view gets wider by so many degrees, and the car runs a little away from it, in metres. */
const RUSH = { wider: 9, away: 1.3 };
const HALF = Math.tan((FOV * Math.PI) / 360);

export type Focus = { at: Vec3; heading: number; width: number; depth: number; height: number };

export type FollowCamera = ReturnType<typeof createCamera>;

/** Follows the visitor on a boom. It runs once for each picture, not once for each step. */
export function createCamera(world: World, start: { heading: number }) {
  const ball = world.ball(SKIN);
  let heading = start.heading;
  let tilt = 0.22;
  const wished: Record<CameraMode, number> = {
    outdoors: MODES.outdoors.distance,
    indoors: MODES.indoors.distance,
    cabin: MODES.cabin.distance,
    car: MODES.car.distance,
  };
  let length: number = MODES.outdoors.distance;
  let reach: number = MODES.outdoors.distance;
  let height: number = MODES.outdoors.height;
  let feet = NaN;
  /** The direction of the car in the last picture. */
  let drives = NaN;
  let follows = true;
  /** How much of a boost is seen, from 0 to 1. */
  let rushes = 0;
  let sinceLook = PATIENCE;
  let at: Vec3 = { x: 0, y: 0, z: 0 };
  let target: Vec3 = { x: 0, y: 0, z: 0 };

  let focus: Focus | null = null;
  /** From 0, behind the visitor, to 1, in front of what they look at. */
  let near = 0;
  let seen = { at, target };
  const screen: Screen = { aspect: 16 / 9, right: 0, bottom: 0 };

  /** Straight in front, so far away that all of it fits in the free part of the screen. */
  function frontOf({ at: middle, heading: faces, width, depth, height: high }: Focus) {
    const [across, up] = [HALF * screen.aspect, HALF];
    const distance = Math.max(
      (width * 0.54) / (across * (1 - screen.right)),
      (high * 0.56) / (up * (1 - screen.bottom)),
    );
    // Something large and low is seen a little from above.
    const lift = Math.max(0, depth - 3.2) * 1.4;
    const from = place(vec(0, high * 0.52 + lift, depth / 2 + 0.3), middle, faces);
    const away = direction(faces);
    const by = vec(away.x * distance, 0, away.z * distance);
    const free = world.cast(ball, from, by, OPAQUE)?.distance ?? distance;
    // Moves aside, so the middle of the exhibit is in the middle of what is free.
    const aside = place(
      vec(across * free * screen.right, -up * free * screen.bottom, 0),
      vec(),
      faces,
    );
    const eye = vec(
      from.x + away.x * free + aside.x,
      from.y + aside.y,
      from.z + away.z * free + aside.z,
    );
    const down = (lift * 1.2) / (free + depth / 2);
    return { at: eye, target: vec(eye.x - away.x, eye.y - down, eye.z - away.z) };
  }

  return {
    /** Tells the camera about the shape of the screen, and what a panel covers. */
    fit(now: Partial<Screen>) {
      Object.assign(screen, now);
    },
    /** Looks at something from the front, or at the visitor again. */
    focus(what: Focus | null) {
      focus = what;
      if (what) seen = frontOf(what);
    },
    /** How much the view belongs to what the visitor looks at, from 0 to 1. */
    get near() {
      return near;
    },
    /** A setting of the visitor: some people get sick when the view turns by itself. */
    follow(yes: boolean) {
      follows = yes;
    },

    frame(
      seconds: number,
      visitor: { at: Vec3; heading: number; speed: number; lift: number; rush?: number },
      look: Look,
      mode: CameraMode,
    ) {
      const setting = MODES[mode];
      const looked = look.turn !== 0 || look.tilt !== 0;
      sinceLook = looked ? 0 : sinceLook + seconds;
      heading += look.turn;
      tilt = clamp(tilt + look.tilt, TILT.lowest, TILT.highest);
      wished[mode] = clamp(
        wished[mode] * (1 + look.zoom * 0.12),
        setting.nearest,
        setting.furthest,
      );

      // Walking to the side slowly turns the view, so the keyboard alone is enough. Walking toward the
      // camera does not: it would spin around.
      const turn = turnBetween(heading, visitor.heading);
      const canFollow = follows && sinceLook > PATIENCE;
      if (mode === "car") {
        // The keys steer the car and not the view, so the view stays behind it: it turns together with the car, and
        // what is missing comes softly. Who gets sick from that sees the car as if they sat in it.
        const turned = Number.isNaN(drives) ? 0 : turnBetween(drives, visitor.heading);
        const share = follows ? 0.62 : 1;
        heading += turned * share;
        if (canFollow && visitor.speed > 0.5)
          heading += (turn - turned * share) * ease(3.2, seconds);
      } else if (canFollow && mode === "cabin" && visitor.speed < 0.5) {
        // In a cabin the visitor turns to the door, and the view goes with them.
        heading += turn * ease(3, seconds);
      } else if (canFollow && !look.byHand && visitor.speed > 0.5 && Math.abs(turn) < 2.4) {
        const strength =
          Math.min(1, visitor.speed / 4) * Math.sin(Math.min(Math.abs(turn), Math.PI / 2));
        heading += Math.sign(turn) * Math.min(Math.abs(turn), strength * 1.3 * seconds);
      }
      drives = mode === "car" ? visitor.heading : NaN;

      // Steps and landings would shake the picture, so the height follows with a small delay.
      const own = visitor.at.y - visitor.lift;
      const jump = own - feet;
      feet = Number.isNaN(feet) || Math.abs(jump) > 3 ? own : feet + jump * ease(14, seconds);
      height += (setting.height - height) * ease(4, seconds);
      target = { x: visitor.at.x, y: feet + visitor.lift + height, z: visitor.at.z };

      const forward = direction(heading);
      const back = {
        x: -forward.x * Math.cos(tilt),
        y: Math.sin(tilt),
        z: -forward.z * Math.cos(tilt),
      };
      const rush = follows ? (visitor.rush ?? 0) : 0;
      rushes += (rush - rushes) * ease(rush > rushes ? 3.5 : 1.8, seconds);
      if (Math.abs(rush - rushes) < 0.002) rushes = rush;
      length += (wished[mode] + rushes * RUSH.away - length) * ease(6, seconds);
      const boom = { x: back.x * length, y: back.y * length, z: back.z * length };
      const free = world.sight(ball, SKIN, target, boom, OPAQUE) ?? length;
      // In front of a wall at once, away from it slowly.
      reach = free < reach ? free : reach + (free - reach) * ease(5, seconds);
      at = {
        x: target.x + back.x * reach,
        y: target.y + back.y * reach,
        z: target.z + back.z * reach,
      };

      if (focus) seen = frontOf(focus);
      near = clamp(near + ((focus ? 1 : 0) - near) * ease(follows ? 5 : 60, seconds), 0, 1);
      if (Math.abs((focus ? 1 : 0) - near) < 0.002) near = focus ? 1 : 0;
    },

    /** Looks at the back of the visitor again, after a teleport. */
    reset(behind: number) {
      heading = behind;
      tilt = 0.22;
      feet = NaN;
      sinceLook = PATIENCE;
    },

    get at() {
      return near ? mixVec(at, seen.at, near) : at;
    },
    get target() {
      return near ? mixVec(target, seen.target, near) : target;
    },
    /** How wide it sees, from the top to the bottom, in degrees. */
    get fov() {
      return FOV + rushes * RUSH.wider;
    },
    /** The direction of the view on the ground. */
    get heading() {
      return heading;
    },
    get tilt() {
      return tilt;
    },
    get reach() {
      return reach;
    },
  };
}
