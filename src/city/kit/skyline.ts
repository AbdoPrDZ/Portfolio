import { vec, type Vec3 } from "../../sim/space.ts";
import type { City } from "../schema.ts";
import { fromSea } from "./coast.ts";
import { scatter } from "./flat.ts";
import type { Block } from "./land.ts";
import { heightAt } from "./terrain.ts";

/** This far behind the hedge the first of them stands. From nearer one would see that it has no doors. */
const AWAY = 95;
const DEEP = 160;
const COUNT = 190;

/** Blocks without names around the city, so it does not end at a hedge. Nobody can get there. */
export function skylineOf({ radius }: City): Block[] {
  /** Where there are mountains, nobody has built. The way to the sea and the view of it stay free. */
  const isLow = ({ x, z }: Vec3) =>
    heightAt([x, -z]) < 12 && fromSea([x, -z]) > 70 && !(z > 0 && Math.abs(x) < 175);
  const random = scatter(77);
  return Array.from({ length: COUNT }, (_, i) => {
    const angle = ((i + random() * 0.8) / COUNT) * Math.PI * 2;
    const far = radius + AWAY + random() ** 1.4 * DEEP;
    const [width, depth] = [16 + random() * 24, 16 + random() * 20];
    const height = 10 + random() ** 2 * 46;
    const place = vec(Math.cos(angle) * far, 0, Math.sin(angle) * far);
    const at = vec(place.x, heightAt([place.x, -place.z]) - 2, place.z);
    const heading = -angle + (random() - 0.5) * 0.5;
    const tone = Math.floor(random() * 3);
    const block: Block = { at, size: vec(width, height, depth), heading, tone };
    const hasTop = random() <= 0.4;
    // Some have a smaller one on top.
    const top = vec(width * 0.6, 5 + random() * 16, depth * 0.6);
    if (!isLow(at)) return [];
    return hasTop ? [block, { ...block, at: vec(at.x, at.y + height, at.z), size: top }] : [block];
  }).flat();
}
