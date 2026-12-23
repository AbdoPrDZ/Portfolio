import { CONSOLE, KERB } from "../../city/kit/collision.ts";
import { words } from "../../content/words.ts";
import { FIELD, PLACES, TRACK, WALL } from "../exhibits/car.ts";
import { inside, place, vec, type Vec3 } from "../space.ts";
import type { Collider, World } from "../world.ts";
import type { Exhibit } from "./exhibits.ts";
import type { Offer } from "./offers.ts";

/** From so near, in metres from its middle, the car starts by itself for the first visitor. */
const WAKES = 26;
/** How much room a visitor takes on the track, in metres. */
const BODY = 0.35;

/** The track of a car that drives by itself, as a place in the city: people walk on it, and put walls there. */
export function createTrack(world: World, { id, at, heading, machine }: Exhibit) {
  const car = machine.car!;
  const walls = new Map<number, Collider>();
  let seen = -1;
  let isAwake = false;

  /** What the visitor bumps into are the walls that stand now. */
  function build() {
    PLACES.forEach(({ x, z, along }, i) => {
      const collider = walls.get(i);
      if (car.walls[i] && !collider) {
        const long = TRACK.cell + WALL.thick;
        walls.set(
          i,
          world.addMoving({
            kind: "barrier",
            at: place(vec(x, WALL.high / 2, z), at, heading),
            size: vec(
              along === "x" ? long : WALL.thick,
              WALL.high,
              along === "x" ? WALL.thick : long,
            ),
            heading,
          }),
        );
      } else if (!car.walls[i] && collider) {
        world.remove(collider);
        walls.delete(i);
      }
    });
  }

  return {
    /** The middle of the console, in the world. */
    console: place(vec(0, 0, FIELD.z + KERB.thick + CONSOLE.gap), at, heading),
    step(visitor: Vec3) {
      const { x, y, z } = inside(visitor, at, heading);
      car.meet(y > -0.5 && y < 1.5 ? { x, z, radius: BODY } : null);
      if (!isAwake && Math.hypot(x, z) < WAKES) {
        isAwake = true;
        car.start();
      }
      if (machine.version === seen) return;
      seen = machine.version;
      build();
    },
    /** On the track a visitor puts walls, or takes them away. */
    offers(visitor: Vec3, looks: number): Offer[] {
      const local = inside(visitor, at, heading);
      if (Math.abs(local.x) > FIELD.x || Math.abs(local.z) > FIELD.z) return [];
      const i = car.placeBefore(local, looks - heading);
      if (i === null || !(car.walls[i] || car.canStand(i))) return [];
      const { x, z } = PLACES[i]!;
      const isThere = car.walls[i]!;
      return [
        {
          id: `${id}.wall`,
          label: isThere ? words.track.take : words.track.put,
          at: place(vec(x, 0, z), at, heading),
          reach: 3.4,
          act: () => void (isThere ? car.take(i) : car.put(i)),
        },
      ];
    },
  };
}
