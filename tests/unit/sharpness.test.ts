import { describe, expect, it } from "vitest";
import { createSharpness } from "@/scene/sharpness";

/** A graphics card that needs so many milliseconds at one point for each point of the screen, and a screen that shows 60 pictures a second. */
function play(card: number, seconds: number, { fixed = 0, most = 1 } = {}) {
  const sharpness = createSharpness(most);
  const shown: { sharp: number; took: number }[] = [];
  let left = 0;
  for (let time = 0; time < seconds;) {
    const sharp = sharpness.now;
    const needs = fixed + card * sharp * sharp;
    // A picture that is not ready waits for the next time that the screen changes.
    left += needs;
    const took = (Math.max(1, Math.ceil(left / 16.7 - 0.02)) * 16.7) / 1000;
    left = Math.max(0, left - took * 1000);
    shown.push({ sharp, took });
    sharpness.frame(took);
    time += took;
  }
  const late = shown.slice(-600);
  return {
    sharpness,
    rate: late.length / late.reduce((sum, { took }) => sum + took, 0),
    changes: shown.filter(({ sharp }, i) => i > 0 && sharp !== shown[i - 1]!.sharp).length,
  };
}

describe("the sharpness of the picture", () => {
  it("stays as sharp as the screen when the graphics card is fast enough", () => {
    const { sharpness, changes } = play(11, 30);
    expect(sharpness.now).toBe(1);
    expect(changes).toBe(0);
  });

  it.each([20, 26, 34])("becomes smooth on a card that needs %i ms", (card) => {
    const { sharpness, rate } = play(card, 40);
    expect(rate).toBeGreaterThan(55);
    expect(sharpness.now).toBeGreaterThan(0.6);
    expect(sharpness.now).toBeLessThan(1);
  });

  it("does not change all the time", () => {
    // Each change stops the picture for a moment.
    const { changes } = play(24, 300);
    expect(changes).toBeLessThan(9);
  });

  it("gets sharp again when there is less to draw", () => {
    const { sharpness } = play(30, 20);
    expect(sharpness.now).toBeLessThan(0.9);
    for (let i = 0; i < 60 * 80; i++) sharpness.frame(1 / 60);
    expect(sharpness.now).toBe(1);
  });

  it("keeps the picture sharp when something else is slow", () => {
    const { sharpness, changes } = play(3, 50, { fixed: 30 });
    expect(sharpness.now).toBe(1);
    expect(changes).toBeLessThan(5);
  });

  it("does not care about a pause", () => {
    const sharpness = createSharpness(1.5);
    for (let i = 0; i < 20; i++) sharpness.frame(0.8);
    expect(sharpness.now).toBe(1.5);
  });
});
