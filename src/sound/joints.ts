import { clamp } from "@/sim/space";
import { createVoice } from "./place";
import type { Player } from "./player";

// Everybody in the city is a robot. Their joints have small motors, and their feet are made of plates. All of it is
// calculated here and not loaded.

const RATE = 24000;

/** How a joint moves: seconds, the tone of its motor when it starts, at its fastest and when it stops, and its strength. */
export type Move = { lasts: number; tone: readonly [number, number, number]; loud: number };
export const MOVES = {
  // A leg that swings to its next step. There are some of them, so two steps are never the same.
  "swing-1": { lasts: 0.4, tone: [150, 372, 190], loud: 1 },
  "swing-2": { lasts: 0.38, tone: [160, 398, 176], loud: 0.95 },
  "swing-3": { lasts: 0.42, tone: [146, 356, 204], loud: 1 },
  push: { lasts: 0.3, tone: [210, 690, 420], loud: 1.5 },
  give: { lasts: 0.46, tone: [430, 340, 130], loud: 1.35 },
  lower: { lasts: 1.05, tone: [140, 262, 150], loud: 1.1 },
  raise: { lasts: 0.95, tone: [150, 330, 215], loud: 1.2 },
  arm: { lasts: 0.36, tone: [240, 560, 330], loud: 0.8 },
} satisfies Record<string, Move>;
export type MoveId = keyof typeof MOVES;

/** The motor and its gears: each tone of the motor, and how loud it is. The last two are teeth that meet. */
const TONES = [
  [1, 0.5],
  [2, 1],
  [3, 0.34],
  [4, 0.55],
  [5, 0.16],
  [6, 0.3],
  [9, 0.2],
  [13, 0.11],
] as const;

/** Always the same numbers, so a test hears what a visitor hears. */
function randomly(seed: number) {
  let now = seed;
  return () => ((now = (now * 48271) % 2147483647) / 2147483647) * 2 - 1;
}
const smooth = (part: number) => part * part * (3 - 2 * part);

function loudest(wave: Float32Array, top: number) {
  const most = wave.reduce((so, value) => Math.max(so, Math.abs(value)), 0);
  return wave.map((value) => (value / most) * top);
}

/** A joint that starts, turns and stops. */
export function whirr({ lasts, tone: [starts, top, stops] }: Move, seed = 11) {
  const wave = new Float32Array(Math.round(lasts * RATE));
  const random = randomly(seed);
  let [phase, brush] = [0, 0];
  for (let i = 0; i < wave.length; i++) {
    const part = i / (wave.length - 1);
    const [up, down] = [smooth(clamp(part / 0.3, 0, 1)), smooth(clamp((1 - part) / 0.45, 0, 1))];
    const hertz = part < 0.4 ? starts + (top - starts) * up : stops + (top - stops) * down;
    phase += (hertz / RATE) * 2 * Math.PI;
    let value = 0;
    for (const [n, loud] of TONES) value += Math.sin(phase * n + n) * loud;
    // No gear runs quite round, and the brushes of the motor rustle.
    value *= 0.86 + 0.14 * Math.sin(phase / 7);
    brush += (random() - brush) * 0.45;
    const strength = smooth(clamp(part / 0.12, 0, 1)) * smooth(clamp((1 - part) / 0.35, 0, 1));
    wave[i] = (value + brush * 0.7) * strength;
  }
  return loudest(wave, 0.9);
}

/** A foot of plates that meets the ground: a dull part, and light ones that ring for a moment. */
export function tap(seed = 5) {
  const wave = new Float32Array(Math.round(0.13 * RATE));
  const random = randomly(seed);
  const rings = [
    [96, 1, 34],
    [178, 0.7, 42],
    [655, 0.3, 75],
    [1490, 0.17, 105],
    [2380, 0.09, 150],
  ] as const;
  for (let i = 0; i < wave.length; i++) {
    const time = i / RATE;
    let value = random() * 0.35 * Math.exp(-time * 420);
    for (const [hertz, loud, fades] of rings)
      value +=
        Math.sin(2 * Math.PI * hertz * (1 + seed * 0.004) * time) * loud * Math.exp(-fades * time);
    const ends = clamp((wave.length - 1 - i) / (0.02 * RATE), 0, 1);
    wave[i] = value * Math.min(1, time / 0.0015) * ends;
  }
  return loudest(wave, 0.9);
}

/** A head that turns, for as long as it does. Its end goes over into its beginning. */
export function hum() {
  const wave = new Float32Array(RATE);
  for (let i = 0; i < wave.length; i++)
    for (const [n, loud] of TONES)
      wave[i]! += Math.sin((i / RATE) * 2 * Math.PI * 232 * n + n) * loud * (n > 6 ? 0.5 : 1);
  return loudest(wave, 0.9);
}

/** Seconds of the sounds that go around: long enough that nobody hears them begin again. */
const AROUND = 2.4;
/** Its end goes over into its beginning. */
function around(make: (time: number) => number) {
  const [length, over] = [Math.round(AROUND * RATE), Math.round(0.2 * RATE)];
  const all = Float32Array.from({ length: length + over }, (_, i) => make(i / RATE));
  for (let i = 0; i < over; i++) {
    const part = i / over;
    all[i] = all[i]! * Math.sqrt(part) + all[length + i]! * Math.sqrt(1 - part);
  }
  return loudest(all.slice(0, length), 0.9);
}

/** Soles of metal that slide over stone: a rough noise that catches again and again, and a thin tone in it. */
export function scrape() {
  const random = randomly(23);
  let [low, high, catches, ring] = [0, 0, 1, 0];
  return around((time) => {
    const noise = random();
    low += (noise - low) * 0.34;
    high += (low - high) * 0.1;
    if (random() > 0.996) catches = 1.6;
    catches += (0.75 - catches) * 0.0016;
    ring += (noise - ring) * 0.02;
    const tone = Math.sin(time * 2 * Math.PI * (1910 + ring * 420)) * 0.16;
    return (low - high) * catches * 1.5 + tone * catches * (0.6 + 0.4 * Math.sin(time * 61));
  });
}

/** The air beside somebody who is very fast: soft, and it comes and goes a little. */
export function rush() {
  const random = randomly(41);
  let [soft, softer] = [0, 0];
  return around((time) => {
    soft += (random() - soft) * 0.13;
    softer += (soft - softer) * 0.05;
    return (soft - softer * 0.7) * (0.82 + 0.18 * Math.sin((time / AROUND) * Math.PI * 14));
  });
}

/** Who moves: how loud it is heard, from which side, and how high the voice of their joints is. */
export type Mover = { loud: number; side: number; tone?: number };
export type Joints = ReturnType<typeof createJoints>;

export function createJoints(ctx: BaseAudioContext, player: Player, out: AudioNode) {
  const buffer = (wave: Float32Array) => {
    const made = ctx.createBuffer(1, wave.length, RATE);
    made.getChannelData(0).set(wave);
    return made;
  };
  const moves = new Map(
    Object.entries(MOVES).map(([id, move], i) => [id, buffer(whirr(move, 11 + i * 7))]),
  );
  const taps = [3, 8, 14].map((seed) => buffer(tap(seed)));
  // Motors sit behind their plates, so nothing about them is sharp.
  const soft = ctx.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 2600;
  soft.Q.value = 0.4;
  soft.connect(out);
  const turning = createVoice(ctx, player, soft, buffer(hum()), { soft: 0.07 });
  const scraping = createVoice(ctx, player, out, buffer(scrape()), { soft: 0.035 });
  const rushing = createVoice(ctx, player, out, buffer(rush()), { soft: 0.16 });
  let turn = 0;

  function single(own: AudioBuffer, loud: number, from: number, at: number, rate: number) {
    if (loud < 0.002) return;
    const pan = ctx.createStereoPanner();
    pan.pan.value = from;
    pan.connect(soft);
    player.once(own, loud, at, rate, 0, pan, () => pan.disconnect());
  }

  function does(id: MoveId, { loud, side, tone = 1 }: Mover, at: number, faster = 1) {
    const rate = tone * faster * (0.97 + Math.random() * 0.06);
    single(moves.get(id)!, loud * MOVES[id].loud, side, at, rate);
  }

  return {
    does,
    /** One foot meets the ground, and the other leg swings. `speed` is in metres per second. */
    step(mover: Mover, speed: number, at: number, isSoft = false) {
      turn = (turn + 1 + Math.floor(Math.random() * 2)) % 3;
      const quick = clamp(0.8 + speed * 0.045, 0.8, 1.25);
      does((["swing-1", "swing-2", "swing-3"] as const)[turn]!, mover, at + 0.03, quick);
      // In water and on grass nobody hears the plates.
      if (!isSoft)
        single(taps[turn]!, mover.loud * 1.5, mover.side, at, 0.94 + Math.random() * 0.12);
    },
    land(mover: Mover, strength: number, at: number) {
      single(taps[0]!, mover.loud * 2.4 * strength, mover.side, at, 0.8);
      does("give", { ...mover, loud: mover.loud * strength }, at + 0.02);
    },
    /** A head or a body that turns, in radians per second. */
    turns(loud: number, speed: number, at: number) {
      turning.put(loud * clamp((speed - 0.25) / 3, 0, 1), 0, at);
      turning.pace(clamp(0.72 + speed * 0.11, 0.72, 1.35), at);
    },
    /** Somebody slides on their soles, and somebody is faster than a run: from 0 to 1. */
    speeds(loud: { slides: number; rushes: number }, part: number, at: number) {
      scraping.put(loud.slides * part ** 0.6, 0, at);
      scraping.pace(0.72 + part * 0.45, at);
      rushing.put(loud.rushes * part, 0, at);
      rushing.pace(0.7 + part * 0.5, at);
    },
    end(at: number) {
      for (const voice of [turning, scraping, rushing]) voice.end(at);
    },
  };
}
