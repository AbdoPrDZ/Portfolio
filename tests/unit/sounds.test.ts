import { packSounds, readSounds, type Sound } from "@/lib/audio/bank";
import { createNoises } from "@/sim/noises";
import { vec } from "@/sim/space";
import { boom, RATE } from "@/sound/boom";
import { rotors } from "@/sound/drone";
import { hum, MOVES, rush, scrape, tap, whirr } from "@/sound/joints";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const wave = (hertz: number, seconds: number, rate = 24000, loud = 0.5) =>
  Float32Array.from(
    { length: Math.round(seconds * rate) },
    (_, i) => Math.sin((i / rate) * hertz * 2 * Math.PI) * loud,
  );

const quality = (a: Float32Array, b: Float32Array) => {
  let [own, wrong] = [0, 0];
  a.forEach((value, i) => {
    own += value * value;
    wrong += (value - b[i]!) ** 2;
  });
  return 10 * Math.log10(own / wrong);
};

const read = (file: string) => {
  const data = readFileSync(file);
  return readSounds(data.buffer.slice(data.byteOffset, data.byteOffset + data.length));
};

describe("a file with sounds", () => {
  it("gives back what was put into it", () => {
    const sounds: Sound[] = [
      { id: "low", rate: 24000, samples: wave(100, 1), loop: true, rpm: 1500 },
      { id: "high", rate: 32000, samples: wave(2000, 0.3001, 32000) },
    ];
    const file = packSounds(sounds);
    expect(file.length).toBeLessThan((24000 + 9604) / 2 + 400);
    const back = readSounds(file.buffer as ArrayBuffer);
    expect(back.map(({ id, rate, loop, rpm }) => ({ id, rate, loop, rpm }))).toEqual([
      { id: "low", rate: 24000, loop: true, rpm: 1500 },
      { id: "high", rate: 32000, loop: undefined, rpm: undefined },
    ]);
    back.forEach(({ samples }, i) => {
      expect(samples.length).toBe(sounds[i]!.samples.length);
      expect(quality(sounds[i]!.samples, samples)).toBeGreaterThan(20);
    });
  });

  it("never gets louder than it can be", () => {
    const [back] = readSounds(
      packSounds([{ id: "x", rate: 8000, samples: wave(40, 1, 8000, 3) }]).buffer as ArrayBuffer,
    );
    expect(Math.max(...back!.samples)).toBeLessThanOrEqual(1);
  });
});

/** Loops have no seam, and what is heard once begins and ends in silence: otherwise it would click. */
function isSmooth({ id, loop, samples }: Sound) {
  if (!loop) {
    expect(Math.abs(samples[0]!), id).toBeLessThan(0.02);
    expect(Math.abs(samples.at(-1)!), id).toBeLessThan(0.02);
    return;
  }
  const steps = samples.slice(1).map((value, i) => Math.abs(value - samples[i]!));
  const usual = [...steps].sort((a, b) => a - b)[Math.floor(steps.length * 0.995)]!;
  expect(Math.abs(samples[0]! - samples.at(-1)!), id).toBeLessThan(usual * 1.5);
}

describe("the sounds of the car", () => {
  const sounds = read("public/assets/sounds/car.bin");
  it("are all there, from a quiet engine to a fast one", () => {
    const engine = sounds.filter(({ rpm }) => rpm);
    expect(Math.min(...engine.map(({ rpm }) => rpm!))).toBeLessThan(900);
    expect(Math.max(...engine.map(({ rpm }) => rpm!))).toBeGreaterThan(5000);
    const ids = sounds.map(({ id }) => id);
    for (const id of ["start", "horn", "squeal", "screech", "skid", "gravel", "door-opens"])
      expect(ids).toContain(id);
  });
  it("never click", () => sounds.forEach(isSmooth));
});

describe("the sounds of the city", () => {
  const sounds = read("public/assets/sounds/city.bin");
  it("are all there", () => {
    const ids = sounds.map(({ id }) => id);
    const row = (name: string, many: number) =>
      Array.from({ length: many }, (_, i) => `${name}-${i + 1}`);
    for (const id of [
      ...["birds", "crickets", "frogs", "leaves", "fountain", "fall", "shore", "room", "motor"],
      ...["few-talk", "many-talk", "splash", "slides-open", "slides-shut"],
      ...["lift", "lift-opens", "lift-shuts"],
      ...[...row("voice", 5), ...row("stroke", 2), ...row("step-water", 3)],
      ...["stone", "floor", "grass"].flatMap((ground) => row(`step-${ground}`, 4)),
    ])
      expect(ids).toContain(id);
  });
  it("never click", () => sounds.forEach(isSmooth));
  it("have something to hear from their first moments", () => {
    for (const { id, rate, samples } of sounds.filter((one) => /^(step|voice)/.test(one.id))) {
      const first = samples.subarray(0, Math.round(rate * (id.startsWith("step") ? 0.08 : 0.5)));
      expect(Math.max(...first.map(Math.abs)), id).toBeGreaterThan(0.1);
    }
  });
});

describe("the propellers of a drone", () => {
  it("go on without a click, and are never too loud", () => {
    const wave = rotors(24000);
    expect(Math.max(...wave.map(Math.abs))).toBeCloseTo(0.9, 2);
    const steps = wave.map((value, i) => Math.abs(value - wave[(i + 1) % wave.length]!));
    // From its last point to its first one it is not further than anywhere else.
    expect(steps.at(-1)).toBeLessThan(Math.max(...steps.subarray(0, -1)) + 1e-6);
  });
});

/** The tone of a motor, in hertz: how often its slowest waves come, without the teeth of its gears. */
function toneOf(whole: Float32Array, rate = 24000) {
  const wide = 40;
  const samples = whole.map((_, i) => {
    const near = whole.subarray(Math.max(0, i - wide), i + wide);
    return near.reduce((sum, value) => sum + value, 0) / near.length;
  });
  let [turns, before] = [0, 0];
  for (const value of samples) {
    if (value > 0 && before <= 0) turns++;
    before = value;
  }
  return (turns / samples.length) * rate;
}

describe("the joints of a robot", () => {
  const moves = Object.entries(MOVES).map(([id, move]) => ({
    id,
    rate: 24000,
    samples: whirr(move),
  }));
  it("start and stop without a click, and are never too loud", () => {
    for (const one of [...moves, { id: "tap", rate: 24000, samples: tap() }]) {
      isSmooth(one);
      expect(Math.max(...one.samples.map(Math.abs)), one.id).toBeCloseTo(0.9, 2);
    }
    const wave = hum();
    const steps = wave.map((value, i) => Math.abs(value - wave[(i + 1) % wave.length]!));
    expect(steps.at(-1)).toBeLessThan(Math.max(...steps.subarray(0, -1)) + 1e-6);
  });
  it("slide and rush without an end, and always the same", () => {
    for (const make of [scrape, rush]) {
      const wave = make();
      expect(make()).toEqual(wave);
      expect(Math.max(...wave.map(Math.abs))).toBeCloseTo(0.9, 2);
      // Where it begins again it jumps no further than anywhere else.
      const steps = wave.map((value, i) => Math.abs(value - wave[(i + 1) % wave.length]!));
      expect(steps.at(-1)).toBeLessThanOrEqual(Math.max(...steps.subarray(0, -1)));
    }
    // Metal on stone is much brighter than air.
    expect(toneOf(scrape())).toBeGreaterThan(toneOf(rush()) * 2);
  });
  it("sound like motors that get faster and slower again", () => {
    for (const { id, samples } of moves) {
      const part = (from: number, to: number) =>
        toneOf(samples.subarray(samples.length * from, samples.length * to));
      if (id === "give") expect(part(0.15, 0.4), id).toBeGreaterThan(part(0.7, 0.95) * 1.2);
      else expect(part(0.3, 0.6), id).toBeGreaterThan(part(0, 0.15) * 1.1);
      // Neither a deep drone nor a whistle.
      expect(toneOf(samples), id).toBeGreaterThan(110);
      expect(toneOf(samples), id).toBeLessThan(1000);
    }
  });
});

describe("the air that closes behind something very fast", () => {
  it("is one deep blow that fades", () => {
    const wave = boom();
    expect(boom()).toEqual(wave);
    isSmooth({ id: "boom", rate: RATE, samples: wave });
    const loud = (from: number, to: number) =>
      Math.sqrt(
        wave.subarray(from * RATE, to * RATE).reduce((so, v) => so + v * v, 0) /
          ((to - from) * RATE),
      );
    expect(loud(0, 0.15)).toBeGreaterThan(loud(0.5, 0.8) * 3);
    expect(loud(0.5, 0.8)).toBeGreaterThan(loud(1.2, 1.5));
    expect(toneOf(wave.subarray(RATE * 0.06, RATE * 0.4))).toBeLessThan(400);
  });
});

describe("noises", () => {
  it("are heard once, and old ones are forgotten", () => {
    const noises = createNoises();
    expect(noises.take()).toEqual([]);
    for (let i = 0; i < 40; i++) noises.make("knock", vec(i), 0.5);
    const heard = noises.take();
    expect(heard.length).toBeLessThan(30);
    expect(heard.at(-1)!.at.x).toBe(39);
    expect(noises.take()).toEqual([]);
  });

  it("never come later into a list that was taken before", () => {
    const noises = createNoises();
    const before = noises.take();
    noises.make("knock", vec());
    expect(before).toEqual([]);
    expect(noises.take()).toHaveLength(1);
  });
});
