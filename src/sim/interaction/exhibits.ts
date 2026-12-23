import type { ExhibitContent } from "../../city/exhibits.ts";
import { words } from "../../content/words.ts";
import { STEP } from "../loop.ts";
import { clamp, inside, place, vec, type Vec3 } from "../space.ts";
import { createMachine, movesOf, type Machine } from "./machine.ts";
import type { World } from "../world.ts";
import type { Offer } from "./offers.ts";
import { createTrack } from "./track.ts";

/** Where an exhibit stands in the city, and what it shows. */
export type ExhibitPlace = {
  id: string;
  /** The middle of its footprint, on the floor. It faces `heading`. */
  at: Vec3;
  heading: number;
  width: number;
  depth: number;
  height: number;
  content: ExhibitContent;
};
export type Exhibit = ExhibitPlace & { machine: Machine };

/** From how far a person can use an exhibit, in metres from its edge. */
const REACH = 3.2;

export function createExhibits(world: World, places: ExhibitPlace[], open: (id: string) => void) {
  const all: Exhibit[] = places.map((spot) => ({
    ...spot,
    machine: createMachine(movesOf(spot.content)),
  }));
  const tracks = new Map(
    all.flatMap((exhibit) =>
      exhibit.machine.car ? [[exhibit.id, createTrack(world, exhibit)]] : [],
    ),
  );

  let clock = 0;
  return {
    all,
    /** Seconds, for things that turn or float while nobody touches them. */
    get clock() {
      return clock;
    },
    find: (id: string) => all.find((exhibit) => exhibit.id === id) ?? null,
    offers({ at, heading: looks }: { at: Vec3; heading: number }): Offer[] {
      return all.flatMap((exhibit): Offer[] => {
        const { id, width, depth, heading, content } = exhibit;
        if (Math.hypot(exhibit.at.x - at.x, exhibit.at.z - at.z) > width + depth + REACH) return [];
        const local = inside(at, exhibit.at, heading);
        const label = `${words.exhibit.look}: ${content.title}`;
        const track = tracks.get(id);
        if (track) {
          const use = { id, label, at: track.console, reach: REACH, act: () => open(id) };
          return [use, ...track.offers(at, looks)];
        }
        // Nobody reads an exhibit from behind.
        if (local.z < -depth / 2) return [];
        const nearest = vec(
          clamp(local.x, -width / 2, width / 2),
          0,
          clamp(local.z, -depth / 2, depth / 2),
        );
        return [
          {
            id,
            label,
            at: place(nearest, exhibit.at, heading),
            reach: REACH,
            act: () => open(id),
          },
        ];
      });
    },
    step(visitor: Vec3) {
      clock += STEP;
      for (const track of tracks.values()) track.step(visitor);
      for (const { machine } of all) machine.step();
    },
  };
}
