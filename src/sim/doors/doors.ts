import type { DoorKind } from "../../city/kit/types.ts";
import { STEP } from "../loop.ts";
import { clamp, vec, type Vec3 } from "../space.ts";
import type { Collider, World } from "../world.ts";

/** Somebody this near to the middle of a door opens it, and keeps it open. */
const NEAR = 2.6;
/** Seconds from closed to open. */
const SLIDE = 0.45;
/** Seconds that a door stays open after the last person went away. */
const PATIENCE = 1.2;

export type DoorPlace = {
  id: string;
  kind: DoorKind;
  at: Vec3;
  heading: number;
  width: number;
  height: number;
};

export type Doors = ReturnType<typeof createDoors>;

/**
 * Sliding doors that open for everybody who comes near. As soon as one starts to open it stops nobody, and
 * it is solid again only when it is closed, so it can never push or catch a person. The doors of elevators
 * are moved by the elevator instead.
 */
export function createDoors(world: World, places: DoorPlace[]) {
  const doors = places
    .filter(({ kind }) => kind !== "elevator")
    .map((place) => ({
      place,
      open: 0,
      before: 0,
      waiting: 0,
      panel: world.addMoving(panelOf(place)) as Collider,
    }));

  return {
    step(people: Vec3[]) {
      for (const door of doors) {
        const { at, width } = door.place;
        door.before = door.open;
        const near = people.some(
          (person) =>
            Math.abs(person.y - at.y) < 2 &&
            Math.hypot(person.x - at.x, person.z - at.z) < NEAR + width / 4,
        );
        door.waiting = near ? PATIENCE : door.waiting - STEP;
        const change = (door.waiting > 0 ? STEP : -STEP) / SLIDE;
        door.open = clamp(door.open + change, 0, 1);
        const isClosed = door.open === 0;
        if (isClosed === (door.before === 0)) continue;
        world.enable(door.panel, isClosed);
      }
    },
    /** How far each door is open, from 0 to 1, between the last two steps. */
    open: (index: number, between: number) => {
      const door = doors[index]!;
      return door.before + (door.open - door.before) * between;
    },
    places: doors.map(({ place }) => place),
    dispose() {
      for (const { panel } of doors) world.remove(panel);
    },
  };
}

export const panelOf = ({ at, heading, width, height }: DoorPlace) => ({
  kind: "door" as const,
  at: vec(at.x, at.y + height / 2, at.z),
  size: vec(width, height, 0.12),
  heading,
});
