import { createLoop, STEP } from "@/sim/loop";
import { describe, expect, it } from "vitest";

function count(frame: number, seconds: number) {
  let steps = 0;
  const loop = createLoop(() => steps++);
  for (let i = 0; i < Math.round(seconds / frame); i++) loop.advance(frame);
  return steps;
}

describe("the loop", () => {
  it("runs sixty steps a second, whatever the frame rate", () => {
    for (const rate of [24, 30, 60, 75, 120, 144, 240]) {
      expect(Math.abs(count(1 / rate, 10) - 600), `${rate} pictures a second`).toBeLessThanOrEqual(
        1,
      );
    }
  });

  it("says how far a picture is between two steps", () => {
    const loop = createLoop(() => {});
    expect(loop.advance(STEP / 2)).toBeCloseTo(0.5);
    expect(loop.advance(STEP / 4)).toBeCloseTo(0.75);
    expect(loop.advance(STEP / 2)).toBeCloseTo(0.25);
  });

  it("does not catch up on a long pause", () => {
    let steps = 0;
    const loop = createLoop(() => steps++);
    loop.advance(3600);
    expect(steps).toBeLessThanOrEqual(6);
  });

  it("does nothing while it is paused, and goes on after it", () => {
    let steps = 0;
    const loop = createLoop(() => steps++);
    loop.paused = true;
    loop.advance(1);
    expect(steps).toBe(0);
    loop.paused = false;
    loop.advance(STEP);
    expect(steps).toBe(1);
  });
});
