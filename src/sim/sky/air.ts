import { clamp } from "../space.ts";

// How the air scatters the light of the sun: the reason why the sky is blue at noon and red in the evening. The
// numbers are those of the real atmosphere. Distances are in kilometres, colours are red, green and blue.
// The method follows S. Hillaire, "A Scalable and Production Ready Sky and Atmosphere Rendering Technique" (2020).

export type Rgb = [number, number, number];

const EARTH = 6360;
const TOP = 6460;
/** The city stands this high. */
const HERE = EARTH + 0.2;
/** Scattering by the air itself, by dust, and what the dust and the ozone swallow, per kilometre. */
const RAYLEIGH: Rgb = [5.802e-3, 13.558e-3, 33.1e-3];
const MIE = 3.996e-3;
const MIE_ALL = 4.44e-3;
const OZONE: Rgb = [0.9e-3, 2.6e-3, 0.12e-3];
/** Dust throws most light forward: this makes the bright glow around the sun. */
const FORWARD = 0.78;
/** The ground sends back this part of the light. */
const GROUND = 0.3;

const air = (r: number) => Math.exp(-(r - EARTH) / 8);
const dust = (r: number) => Math.exp(-(r - EARTH) / 1.2);
const ozone = (r: number) => Math.max(0, 1 - Math.abs(r - EARTH - 25) / 15);

/** From a height in a direction to the end of the air, or to the ground. */
function reach(r: number, up: number) {
  const b = r * up;
  const toGround = b * b - (r * r - EARTH * EARTH);
  if (up < 0 && toGround > 0) return { long: -b - Math.sqrt(toGround), ground: true };
  return { long: -b + Math.sqrt(b * b - (r * r - TOP * TOP)), ground: false };
}

const [UPS, HIGHS] = [96, 24];
/** The light that is left after the way from a height to the end of the air. */
let left: Float32Array | null = null;
function makeLeft() {
  const table = new Float32Array(UPS * HIGHS * 3);
  for (let j = 0; j < HIGHS; j++) {
    const r = EARTH + 0.001 + (j / (HIGHS - 1)) ** 2 * (TOP - EARTH - 0.002);
    for (let i = 0; i < UPS; i++) {
      const t = (i / (UPS - 1)) * 2 - 1;
      const up = Math.sign(t) * t * t;
      const { long, ground } = reach(r, up);
      const sums = [0, 0, 0];
      const steps = 40;
      for (let k = 0; k < steps; k++) {
        const s = ((k + 0.5) / steps) * long;
        const h = Math.sqrt(r * r + s * s + 2 * r * s * up);
        const [a, d, o] = [air(h), dust(h), ozone(h)];
        for (let c = 0; c < 3; c++)
          sums[c]! += ((RAYLEIGH[c]! * a + MIE_ALL * d + OZONE[c]! * o) * long) / steps;
      }
      for (let c = 0; c < 3; c++) table[(j * UPS + i) * 3 + c] = ground ? 0 : Math.exp(-sums[c]!);
    }
  }
  return table;
}
/** Reads the table between its entries. The answer goes into `to`. */
function leftAt(r: number, up: number, to: Rgb) {
  const table = (left ??= makeLeft());
  const x = ((Math.sign(up) * Math.sqrt(Math.abs(up)) + 1) / 2) * (UPS - 1);
  const y = Math.sqrt(clamp((r - EARTH) / (TOP - EARTH), 0, 1)) * (HIGHS - 1);
  const [i, j] = [Math.min(UPS - 2, Math.floor(x)), Math.min(HIGHS - 2, Math.floor(y))];
  const [u, v] = [x - i, y - j];
  const at = (j * UPS + i) * 3;
  for (let c = 0; c < 3; c++) {
    const a = table[at + c]! * (1 - u) + table[at + 3 + c]! * u;
    const b = table[at + UPS * 3 + c]! * (1 - u) + table[at + UPS * 3 + 3 + c]! * u;
    to[c] = a * (1 - v) + b * v;
  }
  return to;
}

/** The light of the sun that reaches the city, as a part of what arrives outside the air. */
export function sunlight(height: number): Rgb {
  const light = leftAt(HERE, Math.sin(Math.max(height, -0.02)), [0, 0, 0]);
  // The sun is not a point: it goes down over some time.
  const part = clamp((height + 0.006) / 0.016, 0, 1);
  return light.map((value) => value * part) as Rgb;
}

const MANY_UPS = 24;
const MANY_HIGHS = 10;
/** Light that was scattered more than once, the same in all directions, for each height and height of the sun. */
let many: Float32Array | null = null;
function makeMany() {
  const table = new Float32Array(MANY_UPS * MANY_HIGHS * 3);
  const sun: Rgb = [0, 0, 0];
  const around = 6;
  for (let j = 0; j < MANY_HIGHS; j++) {
    const r = EARTH + 0.01 + (j / (MANY_HIGHS - 1)) ** 2 * (TOP - EARTH - 0.02);
    for (let i = 0; i < MANY_UPS; i++) {
      const sunUp = (i / (MANY_UPS - 1)) * 1.3 - 0.3;
      const sunSide = Math.sqrt(Math.max(0, 1 - sunUp * sunUp));
      const [once, again] = [
        [0, 0, 0],
        [0, 0, 0],
      ] as [number[], number[]];
      for (let a = 0; a < around; a++) {
        for (let b = 0; b < around; b++) {
          const up = 1 - (2 * (a + 0.5)) / around;
          const turn = (2 * Math.PI * (b + 0.5)) / around;
          const cosine = up * sunUp + Math.sqrt(1 - up * up) * Math.cos(turn) * sunSide;
          const { long, ground } = reach(r, up);
          const steps = 12;
          const step = long / steps;
          const through = [1, 1, 1];
          for (let k = 0; k < steps; k++) {
            const s = (k + 0.5) * step;
            const h = Math.sqrt(r * r + s * s + 2 * r * s * up);
            const [d0, d1, d2] = [air(h), dust(h), ozone(h)];
            leftAt(h, (r * sunUp + s * cosine) / h, sun);
            for (let c = 0; c < 3; c++) {
              const scatter = RAYLEIGH[c]! * d0 + MIE * d1;
              const all = RAYLEIGH[c]! * d0 + MIE_ALL * d1 + OZONE[c]! * d2;
              const stays = Math.exp(-all * step);
              const got = (through[c]! * (1 - stays)) / Math.max(all, 1e-9);
              once[c]! += (got * scatter * sun[c]!) / (4 * Math.PI);
              again[c]! += got * scatter;
              through[c]! *= stays;
            }
          }
          if (ground) {
            const sunOn = Math.max(0, (r * sunUp + long * cosine) / EARTH);
            leftAt(EARTH + 0.01, sunOn, sun);
            for (let c = 0; c < 3; c++)
              once[c]! += (through[c]! * sun[c]! * sunOn * GROUND) / Math.PI;
          }
        }
      }
      const count = around * around;
      for (let c = 0; c < 3; c++)
        table[(j * MANY_UPS + i) * 3 + c] = once[c]! / count / (1 - again[c]! / count);
    }
  }
  return table;
}
function manyAt(r: number, sunUp: number, to: Rgb) {
  const table = (many ??= makeMany());
  const x = clamp((sunUp + 0.3) / 1.3, 0, 1) * (MANY_UPS - 1);
  const y = Math.sqrt(clamp((r - EARTH) / (TOP - EARTH), 0, 1)) * (MANY_HIGHS - 1);
  const [i, j] = [Math.min(MANY_UPS - 2, Math.floor(x)), Math.min(MANY_HIGHS - 2, Math.floor(y))];
  const [u, v] = [x - i, y - j];
  const at = (j * MANY_UPS + i) * 3;
  for (let c = 0; c < 3; c++) {
    const a = table[at + c]! * (1 - u) + table[at + 3 + c]! * u;
    const b = table[at + MANY_UPS * 3 + c]! * (1 - u) + table[at + MANY_UPS * 3 + 3 + c]! * u;
    to[c] = a * (1 - v) + b * v;
  }
  return to;
}

const [sun, more]: [Rgb, Rgb] = [
  [0, 0, 0],
  [0, 0, 0],
];
/**
 * The light that comes from a direction of the sky, for a sun of strength 1. `up` and `sunUp` are the sines of
 * the heights, and `turn` is the angle between both on the ground.
 */
export function skyLight(up: number, turn: number, sunUp: number, steps = 18): Rgb {
  const side = Math.sqrt(Math.max(0, 1 - up * up)) * Math.sqrt(Math.max(0, 1 - sunUp * sunUp));
  const cosine = clamp(up * sunUp + side * Math.cos(turn), -1, 1);
  const byAir = (3 / (16 * Math.PI)) * (1 + cosine * cosine);
  const g = FORWARD;
  const byDust =
    ((3 / (8 * Math.PI)) * ((1 - g * g) * (1 + cosine * cosine))) /
    ((2 + g * g) * (1 + g * g - 2 * g * cosine) ** 1.5);

  const { long } = reach(HERE, up);
  const light: Rgb = [0, 0, 0];
  const through = [1, 1, 1];
  let before = 0;
  for (let k = 0; k < steps; k++) {
    // Short steps near the ground, where most of the air is.
    const end = ((k + 1) / steps) ** 2 * long;
    const step = end - before;
    const s = before + step * 0.4;
    before = end;
    const h = Math.sqrt(HERE * HERE + s * s + 2 * HERE * s * up);
    const sunHere = (HERE * sunUp + s * cosine) / h;
    const [d0, d1, d2] = [air(h), dust(h), ozone(h)];
    leftAt(h, sunHere, sun);
    manyAt(h, sunHere, more);
    for (let c = 0; c < 3; c++) {
      const [a, d] = [RAYLEIGH[c]! * d0, MIE * d1];
      const all = a + MIE_ALL * d1 + OZONE[c]! * d2;
      const stays = Math.exp(-all * step);
      const got = (through[c]! * (1 - stays)) / Math.max(all, 1e-9);
      light[c]! += got * (sun[c]! * (a * byAir + d * byDust) + more[c]! * (a + d));
      through[c]! *= stays;
    }
  }
  return light;
}
