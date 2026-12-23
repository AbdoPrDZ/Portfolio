import { solidsOf, type Ground } from "../../city/kit/collision.ts";
import { contentOf } from "../../city/exhibits.ts";
import { groundOf, layoutOf } from "../../city/kit/layout.ts";
import { ELEVATOR_DOOR } from "../../city/kit/stairs.ts";
import { exhibitsIn } from "../../city/places.ts";
import type { Building } from "../../city/schema.ts";
import { lines as allLines } from "../../content/lines/index.ts";
import type { Lines } from "../../content/schema.ts";
import type { ElevatorPlace } from "../elevator/elevator.ts";
import type { ExhibitPlace } from "../interaction/exhibits.ts";
import { place, vec } from "../space.ts";
import type { Solid } from "../world.ts";
import type { Level, PlacedBuilding } from "./level.ts";

export const placed = (
  building: Building,
  ground: Ground = groundOf(building),
): PlacedBuilding => ({
  layout: layoutOf(building),
  ground,
});

const linesOf = (id: string, lines: Lines): Lines =>
  Object.fromEntries(Object.entries(lines).filter(([line]) => line.startsWith(`${id}.`)));

/** The solids, doors, elevators, exhibits and robots of buildings, where they stand in the city. */
export function levelParts(buildings: PlacedBuilding[], lines: Lines = allLines) {
  return {
    buildings,
    guides: buildings.map(({ layout, ground }) => ({
      layout,
      ground,
      lines: linesOf(layout.building.id, lines),
    })),
    solids: buildings.flatMap(({ layout, ground }) => solidsOf(layout, ground)),
    elevators: buildings.flatMap(({ layout, ground }) =>
      layout.shafts.map(({ index, at, heading, width, depth }): ElevatorPlace => ({
        id: `${layout.building.id}.elevator-${index}`,
        at: place(at, ground.at, ground.heading),
        heading: heading + ground.heading,
        width,
        depth,
        door: ELEVATOR_DOOR,
        floors: layout.levels.map((y, level) => ({
          level,
          title: layout.building.floors[level]!.title,
          y: ground.at.y + y,
        })),
      })),
    ),
    exhibits: buildings.flatMap(({ layout, ground }) => {
      const exhibits = new Map(exhibitsIn(layout.building).map(({ id, exhibit }) => [id, exhibit]));
      return layout.bays.map(({ id, at, heading, width, depth, height }): ExhibitPlace => ({
        id,
        at: place(at, ground.at, ground.heading),
        heading: heading + ground.heading,
        width,
        depth,
        height,
        content: contentOf(id, exhibits.get(id)!),
      }));
    }),
    doors: buildings.flatMap(({ layout, ground }) =>
      layout.doors.map((door) => ({
        ...door,
        id: `${layout.building.id}.${door.id}`,
        at: place(door.at, ground.at, ground.heading),
        heading: door.heading + ground.heading,
      })),
    ),
  };
}

/** One building by itself on an empty field, with the visitor in front of its entrance. */
export function buildingLevel(
  building: Building,
  /** Tests put it somewhere else, turned, or let its robot say something else. */
  { ground = { at: vec(), heading: 0 }, lines }: { ground?: Ground; lines?: Lines } = {},
): Level {
  const parts = levelParts([placed(building, ground)], lines);
  const { at, heading } = ground;
  const field: Solid = {
    kind: "ground",
    at: place(vec(0, -0.5, 0), at, heading),
    size: vec(140, 1, 140),
    heading,
  };
  return {
    ...parts,
    solids: [...parts.solids, field],
    draw: [field],
    start: {
      at: place(vec(0, 0, building.size.depth / 2 + 9), at, heading),
      heading: heading + Math.PI,
    },
  };
}
