import { packSounds, readSounds, type Sound } from "@/lib/audio/bank";
import { createNoises } from "@/sim/noises";
import { vec } from "@/sim/space";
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
