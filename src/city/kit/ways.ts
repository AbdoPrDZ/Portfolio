import { planHeading, toWorld, vec, type Vec3 } from "../../sim/space.ts";
import { plaza } from "../data/plaza.ts";
import { buildingBox, entrance, onward, type Point } from "../plan.ts";
import type { Building, District } from "../schema.ts";
import { heightAt, softNormalAt } from "./terrain.ts";

/** One arrow on the ground, and how far it is from the start of the way. */
export type Mark = {
  at: Vec3;
  heading: number;
  /** The direction in which the ground under it faces. */
  lean: Vec3;
  far: number;
};

/** From arrow to arrow, in metres. */
const STEP = 3;

/**
 * The way from the door of a building on the plaza to the landmark of a district: along the edge of the inner
 * circle, where all lines begin, and then straight on.
 */
export function wayTo(target: District, districts: District[], buildings: Building[]): Point[] {
  const boxOf = (id: string) => {
    const building = buildings.find((one) => one.id === id)!;
    return buildingBox(
      building,
      districts.find((one) => one.id === id[0])!,
    );
  };
  const home = districts.find(({ square }) => !square)!;
  const start = entrance(boxOf(home.landmark));
  const end = entrance(boxOf(target.landmark));
  const r = plaza.guides - 0.25;
  const [ahead, from] = [onward(target), Math.atan2(start[1], start[0])];
  let turn = Math.atan2(ahead[1], ahead[0]) - from;
  if (turn > Math.PI) turn -= Math.PI * 2;
  if (turn < -Math.PI) turn += Math.PI * 2;
  const steps = Math.max(1, Math.ceil(Math.abs(turn) / 0.05));
  return [
    start,
    ...Array.from({ length: steps + 1 }, (_, i): Point => {
      const angle = from + (turn * i) / steps;
      return [Math.cos(angle) * r, Math.sin(angle) * r];
    }),
    end,
  ];
}

/** Arrows along a way, all with the same distance between them. */
export function marksOn(way: Point[]): Mark[] {
  const marks: Mark[] = [];
  let [walked, next] = [0, STEP];
  way.slice(1).forEach((to, i) => {
    const from = way[i]!;
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const long = Math.hypot(dx, dy);
    for (; next <= walked + long; next += STEP) {
      const part = (next - walked) / long;
      const at = toWorld([from[0] + dx * part, from[1] + dy * part]);
      marks.push({
        at: vec(at.x, heightAt([at.x, -at.z]), at.z),
        lean: softNormalAt([at.x, -at.z]),
        heading: planHeading([dx, dy]),
        far: next,
      });
    }
    walked += long;
  });
  return marks;
}
