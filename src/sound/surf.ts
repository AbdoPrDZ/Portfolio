import { shoreline } from "@/city/kit/coast";
import { ENDS, passing } from "@/city/kit/waves";
import type { Game } from "@/sim/game";
import { clamp, mix, soft, toWorld } from "@/sim/space";
import { createVoice, distance, near, side, type Listener } from "./place";
import { toBuffer, type Player } from "./player";

// The sound of the sea. Each wave is heard when it is seen: it breaks with a roar, runs up the sand and draws back with a
// hiss, first on one side of the beach and then on the other. Far away only the deep part of it is left. The three loops
// are calculated here and not loaded.

export const RATE = 24000;
const LASTS = 6;
const LONG = LASTS * RATE;
/** The end of a loop goes over into its beginning for so many samples. */
const SEAM = RATE * 0.5;

/** How loud the parts are, and at how many metres each has a quarter of its power. High tones do not come far. */
const PARTS = {
  deep: { loud: 0.28, half: 62 },
  roar: { loud: 1.6, half: 36 },
  hiss: { loud: 0.68, half: 19 },
};
/** Nothing of it is heard further away, in metres. */
const REACH = { from: 150, to: 235 };
/** The places on the shore where it comes from: to the left of the visitor, before them and to the right, in metres. */
const STATIONS = [-34, 0, 34];
/** So many metres before the shore the waves break, and there they run out on the sand. */
const BREAKS = 11;
const RUNS_OUT = 2;

const noises = (seed: number) => () => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 2 - 1;
/** How much a simple filter follows, for a tone in hertz. */
const at = (hertz: number) => 1 - Math.exp((-2 * Math.PI * hertz) / RATE);

/** Makes a loop without a seam, with the same power as all others. */
function loopOf(next: (i: number) => number) {
  const all = Float32Array.from({ length: LONG + SEAM }, (_, i) => next(i));
  const loop = all.slice(0, LONG);
  for (let i = 0; i < SEAM; i++) {
    const turn = ((i / SEAM) * Math.PI) / 2;
    loop[i] = all[i]! * Math.sin(turn) + all[LONG + i]! * Math.cos(turn);
  }
  return loop;
}
function even(loop: Float32Array) {
  const power = Math.sqrt(loop.reduce((so, value) => so + value * value, 0) / loop.length);
  // As loud as the recordings are. The few highest peaks are rounded and not cut.
  return loop.map((value) => Math.tanh((value / power) * 0.125));
}

/** Water that falls over itself: many heavy lumps, one after another. */
export function roar() {
  const [random, lumps] = [noises(7), noises(23)];
  let [low, lower, floor, mid, slow, slower] = [0, 0, 0, 0, 0, 0];
  let goal = 0;
  return even(
    loopOf((i) => {
      const noise = random();
      low += (noise - low) * at(620);
      lower += (low - lower) * at(620);
      floor += (lower - floor) * at(70);
      mid += (noise - mid) * at(2600);
      // About eighteen lumps in a second, none like another.
      if (i % 1330 === 0) goal = 0.45 + 0.55 * Math.abs(lumps());
      slow += (goal - slow) * at(9);
      slower += (goal - slower) * at(3);
      return (lower - floor) * 1.7 * slow + (mid - low) * 0.8 * slow * slower;
    }),
  );
}

/** Foam on the sand: a fine hiss, and in it thousands of bubbles that burst. */
export function hiss() {
  const [random, where] = [noises(11), noises(41)];
  let [low, high, slow] = [0, 0, 0];
  const loop = loopOf(() => {
    const noise = random();
    low += (noise - low) * at(1900);
    high += (noise - low - high) * at(6200);
    slow += (Math.abs(noise) - slow) * at(5);
    return high * (0.6 + slow * 0.8);
  });
  for (let n = 0; n < LASTS * 420; n++) {
    const from = Math.floor((where() * 0.5 + 0.5) * LONG);
    const hertz = 900 + 4200 * (where() * 0.5 + 0.5) ** 2;
    const loud = 0.06 + 0.34 * Math.abs(where()) ** 5;
    const fades = 160 + hertz * 0.12;
    for (let i = 0; i < RATE * 0.022; i++) {
      const time = i / RATE;
      loop[(from + i) % LONG]! +=
        Math.sin(2 * Math.PI * hertz * time * (1 + time * 9)) * Math.exp(-time * fades) * loud;
    }
  }
  return even(loop);
}

/** The weight of the water. It is felt more than heard, and it comes far. */
export function deep() {
  const random = noises(3);
  let [low, lower, floor] = [0, 0, 0];
  return even(
    loopOf(() => {
      low += (random() - low) * at(130);
      lower += (low - lower) * at(130);
      floor += (lower - floor) * at(28);
      return lower - floor;
    }),
  );
}

/** How loud a wave is that breaks: at once, and then less and less. `part` begins with 0 when its front arrives. */
export const breaksAt = (part: number) =>
  soft(part / 0.09) * Math.exp(-Math.max(0, part - 0.09) * 4.6);
/** The same for the foam. It comes slower and stays longer. */
export const runsAt = (part: number) =>
  soft(part / 0.2) * Math.exp(-Math.max(0, part - 0.2) * 2.6) * soft((1 - part) / 0.12);

export function createSurf(ctx: BaseAudioContext, player: Player, out: AudioNode) {
  const buffers = { deep: deep(), roar: roar(), hiss: hiss() };
  const [low, loud, fine] = [buffers.deep, buffers.roar, buffers.hiss].map((samples) =>
    toBuffer(ctx, { samples, rate: RATE }),
  );
  const stations = STATIONS.map((beside, i) => {
    // Each begins somewhere else in the loop, or all three would be one sound in the middle.
    const voice = (buffer: AudioBuffer, soften: number) =>
      createVoice(ctx, player, out, buffer, {
        from: 0.7 + i * 1.9,
        rate: 0.95 + i * 0.05,
        soft: soften,
      });
    return { beside, deep: voice(low!, 0.3), roar: voice(loud!, 0.05), hiss: voice(fine!, 0.08) };
  });
  return {
    follow(game: Pick<Game, "calm" | "time">, ears: Listener, now: number) {
      // Who wants less motion sees waves that stand still, but still hears them come and go.
      const time = game.calm ? now : game.time;
      const middle = clamp(ears.at.x, -ENDS.beside[0], ENDS.beside[0]);
      for (const { beside, ...parts } of stations) {
        const x = middle + beside;
        const place = (metres: number) => toWorld([x, shoreline(x) - metres], ears.at.y);
        const spot = place(BREAKS);
        const far = distance(spot, ears.at);
        const reach = clamp((REACH.to - far) / (REACH.to - REACH.from), 0, 1);
        const from = side(ears, spot);
        const [first, last] = [passing(x, BREAKS, time), passing(x, RUNS_OUT, time)];
        const put = (id: keyof typeof PARTS, strength: number, metres = far) =>
          parts[id].put(
            PARTS[id].loud * strength * near(metres, PARTS[id].half) * reach,
            from,
            now,
          );
        const crash = breaksAt(first.part) * first.size ** 2;
        put("deep", 0.2 + 0.8 * crash);
        put("roar", 0.05 + 0.95 * crash);
        put(
          "hiss",
          0.05 + 0.95 * runsAt(last.part) * last.size,
          distance(place(RUNS_OUT), ears.at),
        );
        // The foam gets darker while the water draws back.
        parts.hiss.pace(mix(1.12, 0.78, last.part), now);
      }
    },
    end(now: number) {
      for (const { deep, roar, hiss } of stations)
        for (const one of [deep, roar, hiss]) one.end(now);
    },
  };
}
