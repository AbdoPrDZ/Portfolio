// The waves of the sea, as numbers. The picture of the water calculates the same formula in `src/scene/water/waves.ts`.
// Whoever changes one of them changes the other. Everything that swims, floats or is heard uses this one.

import { fromSea } from "./coast.ts";
import type { Point } from "../plan.ts";

/** Metres between two waves that come in, seconds between them, and how high the highest ones are, in metres. */
export const WAVES = { apart: 21, every: 7.6, high: 1.15 };
/** The part of a wave that is its front: steep where it breaks, and flat far out. Its back is the rest. */
export const FRONT = { steep: 0.085, flat: 0.2, from: 8, to: 34 };
/** So far over its level the last of a wave runs up the sand, in metres. */
export const WASH = 0.3;
/** They get flat to both sides of the beach, so many metres from its middle, and far out. */
export const ENDS = { beside: [94, 122], out: [120, 176] } as const;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** A wave never comes in everywhere at once: how much earlier it is at a place, as a part of the way between two. */
export const along = (x: number) =>
  0.5 * Math.sin(x * 0.017 + 0.6) + 0.26 * Math.sin(x * 0.043 + 2.1) + 0.1 * Math.sin(x * 0.101);
/** Some waves are large and some are small, and none is the same everywhere. From 0.45 to 1. */
const sizeOf = (number: number, x: number) =>
  0.72 + 0.28 * Math.sin(number * 2.399 + x * 0.029 + 2 * Math.sin(number * 1.7));

/**
 * Where the water is in the wave that passes it. `out` is in metres from the shore. `part` begins with 0 at the foot of
 * its front, and is 1 where its back ends.
 */
export function passing(x: number, out: number, time: number) {
  const run = out / WAVES.apart + time / WAVES.every + along(x);
  const number = Math.floor(run);
  return { part: run - number, size: sizeOf(number, x) };
}

/** How much higher than usual the water is, in metres, `out` metres from the shore. */
export function liftOf(x: number, out: number, time: number) {
  if (out <= 0) return 0;
  const { part, size } = passing(x, out, time);
  const front = mix(FRONT.steep, FRONT.flat, smooth(FRONT.from, FRONT.to, out));
  const shape =
    part < front
      ? smooth(0, front, part)
      : Math.exp(-(part - front) * 4.2) * (1 - smooth(0.72, 1, part));
  // They get higher where the water gets flat, break, and are low when they reach the sand.
  const rises = smooth(0.5, 13, out) * mix(1, 0.3, smooth(26, 64, out));
  const swell =
    0.18 * Math.sin(x * 0.035 + out * 0.058 + time * 0.74) +
    0.11 * Math.sin(x * -0.052 + out * 0.093 + time * 1.07 + 1.3);
  const ends = (1 - smooth(...ENDS.out, out)) * (1 - smooth(...ENDS.beside, Math.abs(x)));
  return (WAVES.high * size * shape * rises + swell * smooth(8, 46, out)) * ends;
}

/** The same for a place on the map. */
export const waveAt = (at: Point, time: number) => liftOf(at[0], -fromSea(at), time);
