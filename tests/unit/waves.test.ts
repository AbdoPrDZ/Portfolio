import { land } from "@/city/data/land";
import { fromSea, shoreline } from "@/city/kit/coast";
import { ENDS, liftOf, passing, waveAt, WAVES } from "@/city/kit/waves";
import { WAVES_GLSL } from "@/scene/water/waves";
import { cityLevel } from "@/sim/levels/city";
import { FLOATS } from "@/sim/player/walker";
import { vec } from "@/sim/space";
import { breaksAt, deep, hiss, RATE, roar, runsAt } from "@/sound/surf";
import { describe, expect, it } from "vitest";
import { hold, play } from "../support/play";

/** Every few metres of the sea before the beach, at some moments. */
function* everywhere() {
  for (let time = 0; time < 40; time += 1.7)
    for (let x = -130; x <= 130; x += 6.5)
      for (let out = -4; out < 190; out += 3) yield [x, out, time] as const;
}

describe("the waves of the sea", () => {
  it("are flat on the sand, far out and beside the beach, and never too high", () => {
    let [lowest, highest] = [0, 0];
    for (const [x, out, time] of everywhere()) {
      const lift = liftOf(x, out, time);
      lowest = Math.min(lowest, lift);
      highest = Math.max(highest, lift);
      if (out <= 0 || out >= ENDS.out[1] || Math.abs(x) >= ENDS.beside[1])
        expect(lift, `${x} ${out}`).toBeCloseTo(0, 9);
    }
    // As high as somebody who stands in them can see over, and no deep holes.
    expect(highest).toBeGreaterThan(WAVES.high * 0.8);
    expect(highest).toBeLessThan(WAVES.high * 1.25);
    expect(lowest).toBeGreaterThan(-0.4);
  });

  it("come in to the shore, one after another", () => {
    /** Where the front of the wave is that breaks next, in metres from the shore. */
    const front = (time: number) => {
      for (let out = 60; out > 0; out -= 0.05) if (passing(0, out, time).part > 0.9) return out;
      return 0;
    };
    const start = 3;
    const speed = WAVES.apart / WAVES.every;
    expect(front(start) - front(start + 1)).toBeCloseTo(speed, 0);
    // After that time the next one is where this one was.
    expect(front(start + WAVES.every)).toBeCloseTo(front(start), 1);
  });

  it("are the same in the picture and in the city", () => {
    // The shader as a script: its words for numbers are the only difference.
    const script = WAVES_GLSL.replace(/\/\*\*[^]*?\*\//g, "")
      .replace(
        /\b(?:float|vec2) (\w+)\(([^)]*)\) \{/g,
        (_, name: string, takes: string) => `function ${name}(${takes.replace(/float /g, "")}) {`,
      )
      .replace(/\b(?:float|vec2) (\w+) =/g, "let $1 =")
      .replace(/return vec2\(([^]*?)\);\n/g, (_, both: string) => `return two(${both});\n`);
    const draws = new Function(
      ..."sin,exp,abs,floor,mix,smoothstep,two".split(","),
      `${script}; return liftOf;`,
    )(
      Math.sin,
      Math.exp,
      Math.abs,
      Math.floor,
      (a: number, b: number, t: number) => a + (b - a) * t,
      (a: number, b: number, v: number) => {
        const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
        return t * t * (3 - 2 * t);
      },
      (x: number, y: number) => ({ x, y }),
    ) as typeof liftOf;
    for (const [x, out, time] of everywhere())
      expect(draws(x, out, time), `${x} ${out} ${time}`).toBeCloseTo(liftOf(x, out, time), 3);
  });

  it("carry somebody who swims, and nobody who stands on the ground", async () => {
    const game = await play(cityLevel());
    const deepPlace = vec(10, land.sea.level, -(shoreline(10) - 45));
    game.teleport({ at: deepPlace, heading: 0 });
    let [low, high] = [Infinity, -Infinity];
    hold(game, {}, 1);
    hold(game, {}, 9, () => {
      expect(game.player.deep).toBeGreaterThan(FLOATS - 0.3);
      expect(Math.abs(game.afloat - game.wave(game.player.view(game.between).at))).toBeLessThan(
        0.02,
      );
      [low, high] = [Math.min(low, game.afloat), Math.max(high, game.afloat)];
    });
    expect(high - low).toBeGreaterThan(0.3);

    game.teleport({ at: vec(10, land.sea.level + 1, -(shoreline(10) + 8)), heading: 0 });
    hold(game, {}, 0.5);
    expect(fromSea([10, -game.player.view().at.z])).toBeGreaterThan(0);
    expect(game.afloat).toBe(0);
  });

  it("stand still for somebody who wants less movement", async () => {
    const game = await play(cityLevel());
    game.calm = true;
    const at = [10, shoreline(10) - 30] as const;
    const before = waveAt(at, game.time);
    hold(game, {}, 2);
    expect(waveAt(at, game.time)).toBe(before);
  });
});

describe("the sound of the sea", () => {
  /** The loops are too long for `Math.max`. */
  const most = (all: Float32Array) => all.reduce((so, v) => Math.max(so, Math.abs(v)), 0);
  it("goes on without a click, and all its parts are as loud as the recordings", () => {
    for (const make of [deep, roar, hiss]) {
      const wave = make();
      expect(make()).toEqual(wave);
      expect(wave.length).toBe(6 * RATE);
      const power = Math.sqrt(wave.reduce((so, v) => so + v * v, 0) / wave.length);
      expect(power, make.name).toBeCloseTo(0.12, 1);
      expect(most(wave), make.name).toBeLessThan(0.95);
      const steps = wave.map((value, i) => Math.abs(value - wave[(i + 1) % wave.length]!));
      expect(steps.at(-1), make.name).toBeLessThanOrEqual(most(steps.subarray(0, -1)));
    }
  });

  it("is heard when a wave breaks, and fades until the next one", () => {
    for (const how of [breaksAt, runsAt]) {
      const loud = Array.from({ length: 101 }, (_, i) => how(i / 100));
      const top = loud.indexOf(Math.max(...loud));
      expect(Math.max(...loud)).toBeGreaterThan(0.95);
      expect(top).toBeLessThan(25);
      expect(loud[0]).toBe(0);
      expect(loud.at(-1)).toBeLessThan(0.05);
      loud
        .slice(top)
        .forEach((value, i, all) => expect(value).toBeLessThanOrEqual(all[i - 1] ?? 1));
    }
    // The foam comes after the roar, and stays longer.
    expect(runsAt(0.5)).toBeGreaterThan(breaksAt(0.5) * 2);
  });
});
