// Makes short sounds and endless loops out of recordings.

import { readFileSync } from "node:fs";
import { clamp, mix } from "../../src/sim/space.ts";

export type Take = { samples: Float32Array; rate: number };

/** A recording as one row of numbers from -1 to 1. Both ears become one. */
export function readWav(path: string): Take {
  const file = readFileSync(path);
  if (file.toString("latin1", 0, 4) !== "RIFF") throw new Error(`${path} is not a WAV file`);
  let form = { channels: 1, rate: 44100, bits: 16 };
  for (let at = 12; at + 8 <= file.length;) {
    const id = file.toString("latin1", at, at + 4);
    const size = file.readUInt32LE(at + 4);
    if (id === "fmt ")
      form = {
        channels: file.readUInt16LE(at + 10),
        rate: file.readUInt32LE(at + 12),
        bits: file.readUInt16LE(at + 22),
      };
    if (id === "data") {
      const { channels, bits, rate } = form;
      if (bits !== 16) throw new Error(`${path} has ${bits} bits, and not 16`);
      const count = Math.floor(Math.min(size, file.length - at - 8) / 2 / channels);
      const samples = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        for (let c = 0; c < channels; c++)
          samples[i]! += file.readInt16LE(at + 8 + (i * channels + c) * 2) / 32768 / channels;
      }
      return { samples, rate };
    }
    at += 8 + size + (size & 1);
  }
  throw new Error(`${path} holds no sound`);
}

export const cut = ({ samples, rate }: Take, from: number, to: number): Take => ({
  samples: samples.slice(Math.round(from * rate), Math.round(to * rate)),
  rate,
});

/** Into frequencies and back, in place. The length is a power of two. */
export function fourier(re: Float64Array, im: Float64Array, back = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let size = 2; size <= n; size *= 2) {
    const angle = ((back ? 2 : -2) * Math.PI) / size;
    for (let k = 0; k < size / 2; k++) {
      const [c, s] = [Math.cos(angle * k), Math.sin(angle * k)];
      for (let p = k; p < n; p += size) {
        const q = p + size / 2;
        const [r, m] = [re[q]! * c - im[q]! * s, re[q]! * s + im[q]! * c];
        re[q] = re[p]! - r;
        im[q] = im[p]! - m;
        re[p]! += r;
        im[p]! += m;
      }
    }
  }
  if (back)
    for (let i = 0; i < n; i++) {
      re[i]! /= n;
      im[i]! /= n;
    }
}

const hann = (part: number) => 0.5 - 0.5 * Math.cos(2 * Math.PI * part);

/** The number between two others, found with 24 around it, so nothing gets dull. `keeps` is below 1 to make it slower. */
function between(samples: Float32Array, at: number, keeps: number) {
  const middle = Math.floor(at);
  const reach = Math.ceil(12 / keeps);
  let sum = 0;
  for (let i = middle - reach + 1; i <= middle + reach; i++) {
    const value = samples[i];
    if (!value) continue;
    const x = at - i;
    const wave = x === 0 ? keeps : Math.sin(Math.PI * x * keeps) / (Math.PI * x);
    sum += value * wave * hann((x / reach + 1) / 2);
  }
  return sum;
}

export function resample({ samples, rate }: Take, to: number): Take {
  const step = rate / to;
  const keeps = Math.min(1, 0.96 / step);
  const result = new Float32Array(Math.floor(samples.length / step));
  for (let i = 0; i < result.length; i++) result[i] = between(samples, i * step, keeps);
  return { samples: result, rate: to };
}

/** Seconds between two places at which the turns of an engine are looked for. */
const HOP = 0.02;

/**
 * How fast an engine turns in a recording. In one working cycle of two turns every cylinder fires once. All of its
 * overtones lie at whole multiples of that rhythm, and between them there is less: the row that fits best wins.
 */
export function turnsOf({ samples, rate }: Take, low: number, high: number, window = 4096) {
  const SIZE = 32768;
  const MOST = 1400;
  const octave = 120;
  const speeds = Array.from(
    { length: Math.round(Math.log2(high / low) * octave) },
    (_, i) => low * 2 ** (i / octave),
  );
  const count = Math.max(1, Math.floor(samples.length / rate / HOP));
  const [re, im] = [new Float64Array(SIZE), new Float64Array(SIZE)];
  let best = new Float64Array(speeds.length);
  const ways: Int16Array[] = [];
  for (let t = 0; t < count; t++) {
    const middle = Math.round(t * HOP * rate);
    re.fill(0);
    im.fill(0);
    for (let i = 0; i < window; i++)
      re[i] = (samples[middle + i - window / 2] ?? 0) * hann(i / window);
    fourier(re, im);
    const level = Float64Array.from({ length: Math.floor((MOST * 1.3 * SIZE) / rate) }, (_, i) =>
      Math.log(1e-3 + Math.hypot(re[i]!, im[i]!)),
    );
    const at = (hertz: number) => {
      const place = (hertz * SIZE) / rate;
      const i = Math.floor(place);
      return i + 1 < level.length ? mix(level[i]!, level[i + 1]!, place - i) : Math.log(1e-3);
    };
    const now = new Float64Array(speeds.length);
    const way = new Int16Array(speeds.length);
    speeds.forEach((speed, i) => {
      const cycle = speed / 120;
      let [sum, weights] = [0, 0];
      for (let k = 2; k * cycle < MOST; k++) {
        const weight = (k % 8 === 0 ? 2.2 : k % 2 === 0 ? 1.2 : 0.8) / Math.sqrt(k);
        const beside = at((k - 0.5) * cycle) + at((k + 0.5) * cycle);
        sum += weight * (at(k * cycle) - beside / 2);
        weights += weight;
      }
      // An engine is heavy: it never jumps from one speed to another.
      let [from, most] = [i, -Infinity];
      for (let j = Math.max(0, i - 4); j <= Math.min(speeds.length - 1, i + 4); j++) {
        const value = best[j]! - 0.01 * Math.abs(i - j);
        if (value > most) [most, from] = [value, j];
      }
      now[i] = most + sum / weights;
      way[i] = from;
    });
    best = now;
    ways.push(way);
  }
  let i = best.indexOf(Math.max(...best));
  const path = new Float64Array(count);
  for (let t = count - 1; t >= 0; t--) {
    path[t] = speeds[i]!;
    i = ways[t]![i]!;
  }
  return smooth(path, 0.05 / HOP);
}

function smooth(values: Float64Array, wide: number) {
  const reach = Math.ceil(wide * 3);
  return values.map((_, i) => {
    let [sum, weights] = [0, 0];
    for (let by = -reach; by <= reach; by++) {
      const value = values[i + by];
      if (value === undefined) continue;
      const weight = Math.exp(-((by / wide) ** 2) / 2);
      sum += value * weight;
      weights += weight;
    }
    return sum / weights;
  });
}

/** An engine that gets faster or slower becomes one that turns at `rpm` all the time. */
export function steady(take: Take, path: Float64Array, rpm: number, rate: number): Take {
  const { samples } = take;
  const turns = (at: number) => {
    const place = clamp(at / take.rate / HOP, 0, path.length - 1);
    const i = Math.min(path.length - 2, Math.floor(place));
    return path.length < 2 ? path[0]! : mix(path[i]!, path[i + 1]!, place - i);
  };
  const result: number[] = [];
  const usual = take.rate / rate;
  for (let at = 0; at < samples.length;) {
    const step = (usual * rpm) / turns(at);
    result.push(between(samples, at, Math.min(1, 0.96 / step)));
    at += step;
  }
  return { samples: Float32Array.from(result), rate };
}

/** Equally loud from its beginning to its end. */
export function level({ samples, rate }: Take, seconds: number): Take {
  const reach = Math.round((seconds * rate) / 2);
  const sums = new Float64Array(samples.length + 1);
  samples.forEach((value, i) => (sums[i + 1] = sums[i]! + value * value));
  return {
    rate,
    samples: samples.map((value, i) => {
      const [from, to] = [Math.max(0, i - reach), Math.min(samples.length, i + reach)];
      return (value * 0.1) / Math.sqrt((sums[to]! - sums[from]!) / (to - from) + 1e-9);
    }),
  };
}

/**
 * Pieces of recordings, woven into a loop without a seam. Each next piece starts where it fits best to the end of the
 * one before, so an engine never misses a beat.
 */
export function weave(
  takes: Take[],
  want: { seconds: number; piece: number; fade: number; seek: number },
): Take {
  const { rate } = takes[0]!;
  const [fade, seek, piece] = [want.fade, want.seek, want.piece].map((one) =>
    Math.round(one * rate),
  ) as [number, number, number];
  const long = Math.round(want.seconds * rate);

  /** How equal two places are, from -1 to 1. */
  const alike = (a: ArrayLike<number>, i: number, b: ArrayLike<number>, j: number, every = 1) => {
    let [both, one, two] = [0, 1e-9, 1e-9];
    for (let k = 0; k < fade; k += every) {
      const [x, y] = [a[i + k]!, b[j + k]!];
      both += x * y;
      one += x * x;
      two += y * y;
    }
    return both / Math.sqrt(one * two);
  };
  const bestOf = (count: number, score: (i: number, every: number) => number) => {
    let [best, most] = [0, -Infinity];
    for (let i = 0; i < count; i += 3) {
      const value = score(i, 4);
      if (value > most) [best, most] = [i, value];
    }
    const middle = best;
    for (let i = Math.max(0, middle - 3); i <= Math.min(count - 1, middle + 3); i++) {
      const value = score(i, 1);
      if (value > most || i === Math.max(0, middle - 3)) [best, most] = [i, value];
    }
    return best;
  };
  /** From one to the other, always as loud as both are. */
  const over = (from: number, to: number, part: number, like: number) => {
    const w = part * part * (3 - 2 * part);
    return (from * (1 - w) + to * w) / Math.sqrt(w * w + (1 - w) ** 2 + 2 * like * w * (1 - w));
  };

  const row: number[] = [];
  for (let round = 0; row.length < long + seek + fade; round++) {
    const take = takes[round % takes.length]!.samples;
    const size = Math.min(piece, take.length - seek - fade - 1);
    if (size < fade) throw new Error("A recording is too short for its pieces");
    const start = Math.floor(((round * 0.618) % 1) * (take.length - size - seek - fade));
    if (!row.length) {
      row.push(...take.subarray(start, start + size + fade));
      continue;
    }
    const end = row.length - fade;
    const by = bestOf(seek, (i, every) => alike(row, end, take, start + i, every));
    const like = clamp(alike(row, end, take, start + by), 0, 1);
    for (let k = 0; k < fade; k++)
      row[end + k] = over(row[end + k]!, take[start + by + k]!, k / fade, like);
    for (let k = fade; k < size + fade; k++) row.push(take[start + by + k]!);
  }
  const length = long + bestOf(seek, (i, every) => alike(row, long + i, row, 0, every));
  const like = clamp(alike(row, length, row, 0), 0, 1);
  for (let k = 0; k < fade; k++) row[k] = over(row[length + k]!, row[k]!, k / fade, like);
  return { samples: Float32Array.from(row.slice(0, length)), rate };
}

/** Bands of a third of an octave. */
export const BANDS = Array.from({ length: 21 }, (_, i) => 50 * 2 ** (i / 3));

/** How loud a sound is in each band, in decibels, compared with all of it. `pitch` is how much faster it is played. */
export function bandsOf({ samples, rate }: Take, pitch = 1): number[] {
  const SIZE = 8192;
  const power = new Float64Array(SIZE / 2);
  for (let from = 0; from + SIZE <= samples.length; from += SIZE / 2) {
    const re = Float64Array.from({ length: SIZE }, (_, i) => samples[from + i]! * hann(i / SIZE));
    const im = new Float64Array(SIZE);
    fourier(re, im);
    for (let i = 1; i < power.length; i++) power[i]! += re[i]! ** 2 + im[i]! ** 2;
  }
  const levels = BANDS.map((middle) => {
    const [low, high] = [middle * 2 ** (-1 / 4), middle * 2 ** (1 / 4)].map((hertz) =>
      clamp((hertz / pitch / rate) * SIZE, 1, SIZE / 2 - 1),
    ) as [number, number];
    let sum = 0;
    for (let i = Math.floor(low); i <= Math.ceil(high); i++) sum += power[i]!;
    return sum + 1e-12;
  });
  const all = levels.reduce((sum, one) => sum + one, 0);
  return levels.map((one) => 10 * Math.log10(one / all));
}

/** Makes bands of a loop louder or quieter, in decibels, and leaves its end and its beginning together. */
export function shape({ samples, rate }: Take, gains: number[]): Take {
  const SIZE = 2048;
  const gainAt = (hertz: number) => {
    const place = clamp(Math.log2(Math.max(hertz, 1) / BANDS[0]!) * 3, 0, BANDS.length - 1);
    const i = Math.min(BANDS.length - 2, Math.floor(place));
    // Below everything that a small loudspeaker can play there is only a wish for power.
    const low = hertz < 38 ? -30 : 0;
    return 10 ** ((mix(gains[i]!, gains[i + 1]!, place - i) + low) / 20);
  };
  const re = Float64Array.from({ length: SIZE }, (_, i) =>
    gainAt((Math.min(i, SIZE - i) * rate) / SIZE),
  );
  fourier(re, new Float64Array(SIZE), true);
  const reach = SIZE / 2 - 1;
  const n = samples.length;
  const taps = Float64Array.from(
    { length: reach * 2 + 1 },
    (_, i) => re[(i - reach + SIZE) % SIZE]! * hann(i / (reach * 2)),
  );
  return {
    rate,
    samples: samples.map((_, i) => {
      let sum = 0;
      for (let k = 0; k < taps.length; k++) sum += samples[(i + k - reach + n * 2) % n]! * taps[k]!;
      return sum;
    }),
  };
}

/** As loud as the others, and never so loud that its tops are cut off. */
export function loud({ samples, rate }: Take, wanted = 0.18): Take {
  let [power, peak] = [0, 0];
  for (const value of samples) {
    power += value * value;
    peak = Math.max(peak, Math.abs(value));
  }
  const by = Math.min(wanted / Math.sqrt(power / samples.length), 0.94 / peak);
  return { rate, samples: samples.map((value) => value * by) };
}

/** A sound that is played once: its loudest place is at `peak`, and its ends are silent. */
export function once(
  { samples, rate }: Take,
  { peak = 0.9, begins = 0.004, ends = 0.08 } = {},
): Take {
  const most = samples.reduce((top, value) => Math.max(top, Math.abs(value)), 0);
  const [first, last] = [begins * rate, ends * rate];
  return {
    rate,
    samples: samples.map((value, i) => {
      const fades = Math.min(1, i / first) * Math.min(1, (samples.length - 1 - i) / last);
      return (value * fades * peak) / most;
    }),
  };
}

/** Takes away everything below some frequency: wind in the microphone, and the hum of a room. */
export function without({ samples, rate }: Take, hertz: number): Take {
  const w = (2 * Math.PI * hertz) / rate;
  const [c, a] = [Math.cos(w), Math.sin(w) / Math.SQRT2];
  const [b0, b1] = [(1 + c) / 2 / (1 + a), -(1 + c) / (1 + a)];
  const [a1, a2] = [(-2 * c) / (1 + a), (1 - a) / (1 + a)];
  let now = samples;
  for (let round = 0; round < 2; round++) {
    const next = new Float32Array(now.length);
    let [x1, x2, y1, y2] = [0, 0, 0, 0];
    now.forEach((x, i) => {
      const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
      [x2, x1, y2, y1] = [x1, x, y1, y];
      next[i] = y;
    });
    now = next;
  }
  return { samples: now, rate };
}

/** Where a voice is quietest between two syllables: there it can be cut. Pairs of places, in numbers of samples. */
function syllables({ samples, rate }: Take): [number, number][] {
  const hop = Math.round(rate * 0.01);
  const levels = Array.from({ length: Math.floor(samples.length / hop) }, (_, i) => {
    let sum = 0;
    for (let k = i * hop - hop; k < i * hop + hop * 2; k++) sum += (samples[k] ?? 0) ** 2;
    return Math.sqrt(sum / hop / 3);
  });
  const most = Math.max(...levels);
  const cuts = levels.flatMap((level, i) => {
    const near = levels.slice(Math.max(0, i - 5), i + 6);
    return level === Math.min(...near) ? [i] : [];
  });
  const pieces: [number, number][] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [from, to] = [cuts[i]!, cuts[i + 1]!];
    const loudest = Math.max(...levels.slice(from, to));
    if (loudest > most * 0.16 && to - from >= 7 && to - from < 48)
      pieces.push([from * hop, to * hop]);
  }
  return pieces;
}

/**
 * A voice that says nothing: its syllables in another order, with a breath now and then. The sound of the person
 * stays, and nobody can hear a word.
 */
export function babble(takes: Take[], seconds: number, random: () => number): Take {
  const { rate } = takes[0]!;
  const pieces = takes.flatMap((take, of) =>
    syllables(take).map(([from, to], i) => ({ of, i, samples: take.samples.slice(from, to) })),
  );
  if (pieces.length < 5) throw new Error("There are too few syllables in this voice");
  const fade = Math.round(rate * 0.012);
  const row = new Float32Array(Math.round(seconds * rate));
  let [at, breath] = [0, 3 + Math.floor(random() * 4)];
  const used: (typeof pieces)[number][] = [];
  const rests = Math.min(5, pieces.length - 3);
  while (at < row.length - rate * 0.3) {
    // Never one that followed the last one in the recording, and none that was just heard.
    const last = used.at(-1);
    const free = pieces.filter(
      (one) =>
        !used.slice(-rests).includes(one) && !(last && one.of === last.of && one.i === last.i + 1),
    );
    const piece = free[Math.floor(random() * free.length)]!;
    used.push(piece);
    const { samples } = piece;
    for (let k = 0; k < samples.length && at + k < row.length; k++) {
      const part = Math.min(1, k / fade, (samples.length - 1 - k) / fade);
      row[at + k]! += samples[k]! * Math.sin((part * Math.PI) / 2);
    }
    at += samples.length - fade;
    if (--breath <= 0) {
      at += Math.round(rate * (0.16 + random() * 0.3));
      breath = 4 + Math.floor(random() * 6);
    }
  }
  return { samples: row, rate };
}

/** Numbers that look random, and are the same each time. */
export function luck(seed: number) {
  let now = seed;
  return () => (now = (now * 48271) % 2147483647) / 2147483647;
}
