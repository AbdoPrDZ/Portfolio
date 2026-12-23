import { clamp, mix, vec, type Vec3 } from "../space.ts";
import { skyLight, sunlight, type Rgb } from "./air.ts";
import { moonOf, type Sun } from "./sun.ts";

// What the height of the sun means for everything that is seen: the picture of the sky, the light that falls on
// the city, and how much the lamps are on.

/** The picture of the sky: columns from the sun to the opposite side, rows from the horizon to the zenith. */
export const PICTURE = { width: 48, height: 36 };

export type Sky = {
  sun: Sun;
  /** The sun by day and the moon by night: only one of them gives light. */
  light: { direction: Vec3; colour: Rgb };
  /** Light from the whole sky, and what the ground sends back. */
  above: Rgb;
  below: Rgb;
  /** From 0 by day to 1 when all lamps are on. */
  night: number;
  /** Colours as a screen shows them. */
  sunDisc: Rgb;
  clouds: { lit: Rgb; shade: Rgb };
  /** Red, green, blue and one more number for each place, as a screen shows them. */
  picture: Float32Array;
};

const DEGREE = Math.PI / 180;
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};
const weigh = ([r, g, b]: Rgb) => r * 0.2126 + g * 0.7152 + b * 0.0722;

/** The light of the full moon looks a little blue to people. It is much stronger here than in reality. */
const MOON: Rgb = [0.5, 0.62, 0.9];
const MOONLIGHT = 0.62;
/** The part of the sky's picture that the moon makes. */
const MOON_SKY = 0.05;
/** The sky is never quite black. */
const GLOW: Rgb = [0.0035, 0.0052, 0.0105];

/** From light to what a screen shows, as a camera does it. */
const shown = (value: number) => {
  const film = 1 - Math.exp(-Math.max(0, value));
  return film <= 0.0031308 ? film * 12.92 : 1.055 * film ** (1 / 2.4) - 0.055;
};
export const onScreen = (colour: Rgb): Rgb => colour.map(shown) as Rgb;

/** The average light of the sky, seen from the ground, for a sun at this height. */
function average(sunUp: number): Rgb {
  const sum: Rgb = [0, 0, 0];
  let weights = 0;
  for (const height of [6, 20, 42, 70]) {
    const up = Math.sin(height * DEGREE);
    const weight = up * Math.cos(height * DEGREE);
    for (const turn of [0.35, 1.2, 2.1, 2.9]) {
      const light = skyLight(up, turn, sunUp, 10);
      for (let c = 0; c < 3; c++) sum[c]! += light[c]! * weight;
      weights += weight;
    }
  }
  return sum.map((value) => value / weights) as Rgb;
}

/**
 * Eyes and cameras open in the dark, but not without an end. So an evening is darker than noon, and the night is
 * dark.
 */
const opened = (light: number) => Math.min(0.58 / (light ** 0.78 * 0.09 ** 0.22 + 1e-9), 900);

/** Everything but the picture. The picture is filled by `paint`, all at once or some rows for each picture. */
export function skyOf(sun: Sun): Sky & { paint: (from: number, to: number) => void } {
  const { height } = sun;
  const sunUp = Math.sin(height);
  const moonUp = -sunUp;
  const isDay = height > -0.4 * DEGREE;
  const night = smooth(5 * DEGREE, -4 * DEGREE, height);

  const day = average(sunUp);
  const open = opened(weigh(day));
  const openMoon = opened(weigh(average(Math.max(moonUp, 0.02)))) * MOON_SKY;
  const dark = smooth(-1 * DEGREE, -9 * DEGREE, height);

  const direct = sunlight(isDay ? height : -height);
  // A low sun is weaker, and the eyes make up for a part of it.
  const strength = isDay ? 4.1 * (1 + 0.75 * smooth(25 * DEGREE, 4 * DEGREE, height)) : MOONLIGHT;
  const colour = direct.map((value, c) => value * strength * (isDay ? 1 : MOON[c]!)) as Rgb;

  // Under the horizon there are no shadows, and just above it they would be endless.
  const lowest = Math.sin(2.5 * DEGREE);
  const from = isDay ? sun.direction : moonOf(sun);
  const up = Math.max(from.y, lowest);
  const side = Math.sqrt(1 - up * up) / Math.max(1e-6, Math.hypot(from.x, from.z));

  const tint = day.map((value) => value / Math.max(weigh(day), 1e-9)) as Rgb;
  const amount = mix(mix(0.62, 1.3, smooth(-2 * DEGREE, 22 * DEGREE, height)), 0.34, dark);
  const above = tint.map((value, c) =>
    Math.max(0, mix(1, mix(value, MOON[c]! * 1.5, dark), mix(0.36, 0.9, dark)) * amount),
  ) as Rgb;
  const onGround = colour.map((value) => value * Math.max(0, from.y)) as Rgb;
  const below = above.map((value, c) => value * 0.42 + onGround[c]! * 0.16) as Rgb;

  const picture = new Float32Array(PICTURE.width * PICTURE.height * 4);
  const paint = (first: number, last: number) => {
    for (let row = first; row < Math.min(last, PICTURE.height); row++) {
      const height = (row / (PICTURE.height - 1)) ** 2 * (Math.PI / 2);
      const up = Math.sin(height);
      for (let column = 0; column < PICTURE.width; column++) {
        const turn = (column / (PICTURE.width - 1)) * Math.PI;
        const byDay = skyLight(up, turn, sunUp, 12);
        const byNight = dark > 0 ? skyLight(up, Math.PI - turn, moonUp, 8) : null;
        const at = (row * PICTURE.width + column) * 4;
        for (let c = 0; c < 3; c++) {
          const moon = byNight ? byNight[c]! * openMoon * dark : 0;
          picture[at + c] = shown(byDay[c]! * open + moon + GLOW[c]! * dark);
        }
        picture[at + 3] = 1;
      }
    }
  };

  const lit = colour.map(
    (value, c) => value * (isDay ? 0.36 : 0.075) + above[c]! * mix(0.22, 0.1, dark),
  ) as Rgb;
  const shade = above.map(
    (value, c) => value * mix(0.34, 0.06, dark) + colour[c]! * mix(0.05, 0.015, dark),
  ) as Rgb;
  return {
    sun,
    light: { direction: vec(from.x * side, up, from.z * side), colour },
    above,
    below,
    night,
    sunDisc: onScreen(sunlight(height).map((value) => value * 9) as Rgb),
    clouds: { lit: onScreen(lit), shade: onScreen(shade) },
    picture,
    paint,
  };
}
