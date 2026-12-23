import { buildings as allBuildings } from "../../city/data/buildings/index.ts";
import { city } from "../../city/data/city.ts";
import { districts } from "../../city/data/districts.ts";
import { airwaysOf, PAD, STAND } from "../../city/kit/airways.ts";
import { outsideSolids } from "../../city/kit/collision.ts";
import { STREET_SIZES, type Place } from "../../city/kit/land.ts";
import { roadsOf } from "../../city/kit/roads.ts";
import { landOf, landSolids } from "../../city/kit/streets.ts";
import { ground } from "../../city/kit/terrain.ts";
import { outdoorBoxes } from "../../city/plan.ts";
import type { Building } from "../../city/schema.ts";
import type { AirTraffic } from "../drone/drones.ts";
import { place, planHeading, toWorld, vec } from "../space.ts";
import type { Solid } from "../world.ts";
import { levelParts, placed } from "./buildings.ts";
import type { Level, PlacedBuilding } from "./level.ts";

/** The whole city. Buildings that are not open yet have only their outside, and nobody gets in. */
export function cityLevel(isOpen = ({ open }: Building) => open): Level {
  const land = landOf({ city, districts, buildings: allBuildings });
  const [open, closed] = [true, false].map((wanted) =>
    allBuildings.filter((one) => isOpen(one) === wanted).map((one) => placed(one)),
  ) as [PlacedBuilding[], PlacedBuilding[]];
  const parts = levelParts(open);
  /** The visitor arrives before the door of the pavilion on the plaza. */
  const first = [...open, ...closed].find(({ layout }) => layout.building.id === "p1")!;
  const air = airOf(land);
  const things = [...landSolids(land), ...padSolids(air.pads)];
  const roads = roadsOf({ city, districts, buildings: allBuildings });
  const outsides = (placed: PlacedBuilding[]) =>
    placed.flatMap(({ layout, ground }) => outsideSolids(layout, ground));
  const inTheWay = [...landSolids(land), ...outsides([...open, ...closed])];
  return {
    ...parts,
    closed,
    land,
    solids: [...things, ...parts.solids, ...outsides(closed)],
    streets: {
      roads,
      things: land.flatMap(({ objects }) => objects).filter(({ role }) => role === "bench"),
      doors: [...open, ...closed].map((one) => entranceOf(one, 1).at),
    },
    traffic: {
      roads,
      solids: [...things, ...outsides([...open, ...closed]), ...gardens()],
    },
    air: {
      ...air,
      solids: [
        ...inTheWay.map((one) =>
          one.size.y > TALL
            ? {
                ...one,
                at: { ...one.at, y: one.at.y + ON_ROOFS / 2 },
                size: { ...one.size, y: one.size.y + ON_ROOFS },
              }
            : one,
        ),
        ...gardens(),
      ],
    },
    draw: [],
    ground,
    start: entranceOf(first, 14),
  };
}

/** On the roof of a building, which is so tall, are rails, plants and machines: this much stays free over it. */
const [TALL, ON_ROOFS] = [7, 1.4];
/** From where on a tree has its crown, and how wide that is, as a part of the whole tree. */
const CROWN = { from: 0.3, wide: 0.42 };

/** The ways of the drones over the real ground, and the crowns of the trees that they fly around. */
function airOf(land: Place[]): Omit<AirTraffic, "solids"> {
  const { ways, pads } = airwaysOf({ city, districts, buildings: allBuildings });
  const onGround = (point: readonly [number, number], high = 0) => {
    const at = toWorld(point);
    return vec(at.x, ground.height(at.x, at.z) + ground.water(at.x, at.z) + high, at.z);
  };
  const { tree, basin } = STREET_SIZES;
  return {
    ways: ways.map(({ points, ...way }) => ({
      ...way,
      points: points.map(([x, y, high]) => onGround([x, y], high)),
    })),
    pads: pads.map(({ id, at, toward, stand }) => ({
      id,
      at: onGround(at, PAD.high),
      heading: planHeading(toward),
      stand: onGround(stand),
    })),
    rounds: land
      .flatMap(({ objects }) => objects)
      .flatMap(({ role, at, size = 1 }) => {
        if (role === "basin")
          return [{ at, radius: STREET_SIZES.basin.width * 0.14, height: basin.height }];
        if (role !== "tree") return [];
        const height = tree.height * size;
        return [
          {
            at: { ...at, y: at.y + height * CROWN.from },
            radius: tree.width * size * CROWN.wide,
            height: height * (1 - CROWN.from),
          },
        ];
      }),
  };
}

/** The table of a drone and the stand with its goggles: people walk around them. */
const padSolids = (pads: AirTraffic["pads"]): Solid[] =>
  pads.flatMap(({ at, heading, stand }) => [
    {
      kind: "barrier",
      at: { ...at, y: at.y - PAD.high + 0.3 },
      size: vec(PAD.radius * 1.6, 0.6, PAD.radius * 1.6),
      heading,
      unseen: true,
    },
    {
      kind: "barrier",
      at: { ...stand, y: stand.y + STAND.high / 2 },
      size: vec(STAND.width, STAND.high, STAND.depth),
      heading,
      unseen: true,
    },
  ]);

/** Rooms in the open belong to their buildings: people walk there, but nobody drives there. */
const gardens = (): Solid[] =>
  allBuildings.flatMap((building) => {
    const district = districts.find(({ id }) => id === building.id[0])!;
    return outdoorBoxes(building, district).map(({ box }) => {
      const at = toWorld(box.centre);
      return {
        kind: "barrier",
        at: vec(at.x, ground.height(at.x, at.z) + 1, at.z),
        size: vec(box.width, 2, box.depth),
        heading: planHeading(box.front),
      };
    });
  });

/** Some steps before the door of a building, looking at it. */
export const entranceOf = ({ layout, ground }: PlacedBuilding, away = 7) => ({
  at: place(vec(0, 0, layout.building.size.depth / 2 + away), ground.at, ground.heading),
  heading: ground.heading + Math.PI,
});
