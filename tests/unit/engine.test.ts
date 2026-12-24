import { PACE } from "@/sim/car/body";
import { createEngine, START, TURNS, type Drives } from "@/sim/car/engine";
import { STEP } from "@/sim/loop";
import { describe, expect, it } from "vitest";

const REST: Drives = { speed: 0, gas: 0, boost: false, locked: false, slides: 0 };

/** Lets it run for some seconds, and tells what happened in each step. */
function run(
  engine: ReturnType<typeof createEngine>,
  seconds: number,
  drives: (at: number) => Partial<Drives> = () => ({}),
) {
  return Array.from({ length: Math.round(seconds / STEP) }, (_, i) => {
    engine.step({ ...REST, ...drives(i * STEP) });
    const { rpm, load, gear, on, state } = engine;
    return { rpm, load, gear, on, state };
  });
}
function running() {
  const engine = createEngine();
  engine.start();
  run(engine, 3);
  return engine;
}
/** A start at full gas, as the car of the game drives it. */
const away = (at: number) => ({ speed: Math.min(PACE.road[0], at * 11), gas: 1 });

describe("the engine", () => {
  it("fires, races up and comes to rest", () => {
    const engine = createEngine();
    expect(run(engine, 0.1).every(({ rpm }) => rpm === 0)).toBe(true);
    engine.start();
    const steps = run(engine, 3);
    expect(steps[Math.round((START.fires - 0.05) / STEP)]!.rpm).toBeLessThan(300);
    expect(Math.max(...steps.map(({ rpm }) => rpm))).toBeGreaterThan(1150);
    expect(engine.state).toBe("runs");
    expect(engine.rpm).toBeCloseTo(TURNS.idle, -1);
    engine.stop();
    const ends = run(engine, 1);
    expect(ends.at(-1)).toMatchObject({ rpm: 0, on: 0, state: "off" });
  });

  it("goes through its gears, and never through more than it has turns for", () => {
    const steps = run(running(), 3, away);
    const gears = steps.map(({ gear }) => gear);
    expect(gears[0]).toBe(1);
    expect(Math.max(...gears)).toBeGreaterThanOrEqual(3);
    for (const { rpm } of steps) {
      expect(rpm).toBeLessThanOrEqual(TURNS.most + 150);
      expect(rpm).toBeGreaterThanOrEqual(TURNS.idle - 1);
    }
    // Before every change it turns high, and right after it lower.
    gears.forEach((gear, i) => {
      if (i < 60 && gear > gears[i - 1]!) {
        expect(steps[i]!.rpm).toBeGreaterThan(5000);
        expect(steps[i + 12]!.rpm).toBeLessThan(steps[i]!.rpm - 900);
      }
    });
  });

  it("becomes calm when the car keeps its speed, and works again with the boost", () => {
    const engine = running();
    run(engine, 3, away);
    const calm = run(engine, 5, () => ({ speed: PACE.road[0], gas: 1 })).at(-1)!;
    expect(calm.rpm).toBeLessThan(3000);
    expect(calm.load).toBeLessThan(0.45);
    const kick = run(engine, 0.6, (at) => ({ speed: PACE.road[0] + at * 9, gas: 1, boost: true }));
    expect(kick.at(-1)!.rpm).toBeGreaterThan(calm.rpm + 700);
    expect(kick.at(-1)!.load).toBeGreaterThan(0.9);
  });

  it("does not jump between two gears", () => {
    const engine = running();
    run(engine, 3, away);
    for (const gas of [1, 0.6, 0]) {
      for (let speed = 3; speed < PACE.road[2]; speed += 0.7) {
        const gears = run(engine, 6, () => ({ speed, gas })).map(({ gear }) => gear);
        // It may still find its gear, but it never goes there and back.
        const changes = gears.filter((gear, i) => i > 180 && gear !== gears[i - 1]).length;
        expect(changes, `at ${speed} with ${gas}`).toBeLessThan(2);
      }
    }
  });

  it("is pushed by the car when nobody gives gas, and hears nothing from a wheel that stands", () => {
    const engine = running();
    run(engine, 2, away);
    const steps = run(engine, 0.4, (at) => ({ speed: 20 - at * 3 }));
    expect(steps.at(-1)!.load).toBeLessThan(0.05);
    expect(steps.at(-1)!.rpm).toBeGreaterThan(1500);
    const locked = run(engine, 1, () => ({ speed: 10, locked: true })).at(-1)!;
    expect(locked.rpm).toBeCloseTo(TURNS.idle, -2);
  });

  it("works for a car that drives by itself, too", () => {
    const engine = running();
    const goes = run(engine, 1.5, (at) => ({ speed: at * 6.5, gas: null }));
    expect(goes.at(-1)!.load).toBeGreaterThan(0.6);
    const stops = run(engine, 1, (at) => ({ speed: 9.7 - at * 7, gas: null }));
    expect(stops.at(-1)!.load).toBeLessThan(0.1);
  });
});
