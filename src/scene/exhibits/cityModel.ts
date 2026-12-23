import { buildings } from "@/city/data/buildings/index";
import { city } from "@/city/data/city";
import { districts } from "@/city/data/districts";
import { scatter } from "@/city/kit/flat";
import {
  avenueBox,
  buildingBox,
  distanceTo,
  heights,
  squareBox,
  type Box,
  type Point,
} from "@/city/plan";
import { planHeading } from "@/sim/space";
import type { Shape } from "@/scene/paint";
import type { Skin } from "@/scene/skins/base";

/** The radius of the model, in metres, with the hedge at its edge. */
const RADIUS = 2;
const SCALE = RADIUS / (city.radius + 5);
/** Buildings are a little higher than in the city: from above one would hardly see how high they are. */
const TALL = 1.5;
const TREES = 260;

/** The whole city, small, from the same numbers as the large one. North is behind it, as on a map. */
export function cityModel({ land, materials }: Skin): Shape[] {
  const disc = (radius: number, top: number, colour: string): Shape => ({
    is: "cylinder",
    at: [0, top / 2, 0],
    size: [radius * 2 * SCALE, top, radius * 2 * SCALE],
    round: 64,
    colour,
  });
  const slab = ({ centre: [x, y], front, width, depth }: Box, from: number, to: number) => ({
    at: [x * SCALE, (from + to) / 2, -y * SCALE] as [number, number, number],
    size: [width * SCALE, to - from, depth * SCALE] as [number, number, number],
    turn: [0, planHeading(front), 0] as [number, number, number],
  });

  const lots = buildings.map((building) => {
    const box = buildingBox(
      building,
      districts.find(({ id }) => id === building.id[0])!,
    );
    return { building, box, high: heights(building, city).roof * SCALE * TALL };
  });
  const ways = districts.flatMap((district) => {
    const [square, avenue] = [squareBox(district), avenueBox(district, city)];
    return square && avenue ? [square, avenue] : [];
  });

  const random = scatter(12);
  const isFree = (at: Point) => {
    const far = Math.hypot(...at);
    return (
      far > city.plaza.radius + 6 &&
      Math.abs(far - city.ring.radius) > 12 &&
      [...ways, ...lots.map(({ box }) => box)].every((box) => distanceTo(box, at) > 6)
    );
  };
  const trees = Array.from({ length: TREES }, (_, i): Shape[] => {
    const [angle, r] = [random() * Math.PI * 2, Math.sqrt(random()) * (city.radius - 8)];
    const at: Point = [Math.cos(angle) * r, Math.sin(angle) * r];
    const size = 0.055 + random() * 0.03;
    if (!isFree(at)) return [];
    return [
      {
        is: "ball",
        at: [at[0] * SCALE, 0.02 + size / 2, -at[1] * SCALE],
        size: [size, size * 1.25, size],
        round: 7,
        colour: i % 3 ? land.hedge : land.grass,
      },
    ];
  }).flat();

  return [
    disc(city.radius + 5, 0.035, land.hedge),
    disc(city.radius, 0.037, land.grass),
    disc(city.ring.radius + city.ring.width / 2, 0.04, land.paved.road),
    disc(city.ring.radius - city.ring.width / 2, 0.043, land.grass),
    ...ways.map((box) => ({ ...slab(box, 0.02, 0.047), colour: land.paved.stone })),
    disc(city.plaza.radius, 0.05, land.paved.light),
    ...lots.flatMap(({ building, box, high }): Shape[] => [
      { ...slab(box, 0.03, high), colour: materials.facade.colour },
      // Its colour is that of its robot, so everybody finds their way back to it.
      { ...slab(box, high, high + 0.022), colour: building.robot.accent },
    ]),
    ...land.landmark.map((colour, i): Shape => ({
      at: [0, 0.05 + (i + 0.5) * 0.05, 0],
      size: [0.07 - i * 0.012, 0.05, 0.07 - i * 0.012],
      turn: [0, i * 0.4, 0],
      colour,
    })),
    ...trees,
  ];
}
