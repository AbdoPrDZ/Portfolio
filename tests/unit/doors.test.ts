import type { Level } from "@/sim/levels/level";
import { STEP } from "@/sim/loop";
import { vec } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet, hold, play, randomFrom } from "../support/play";

const DOOR = {
  id: "door",
  kind: "room" as const,
  at: vec(0, 0, 0),
  heading: 0,
  width: 1.8,
  height: 2.5,
};
/** A wall with one door in it. */
const wall: Level = {
  solids: [
    { kind: "ground", at: vec(0, -0.5, 0), size: vec(40, 1, 40) },
    { kind: "wall", at: vec(-10.45, 2, 0), size: vec(19.1, 4, 0.2) },
    { kind: "wall", at: vec(10.45, 2, 0), size: vec(19.1, 4, 0.2) },
  ],
  draw: [],
  start: { at: vec(0, 0, -8), heading: 0 },
  doors: [DOOR],
};

describe("doors", () => {
  it("opens in time for somebody who runs, without slowing them down", async () => {
    const game = await play(wall);
    let slowest = Infinity;
    hold(game, { y: 1, run: true }, 0.6);
    hold(game, { y: 1, run: true }, 1, () => (slowest = Math.min(slowest, game.player.speed)));
    expect(feet(game).z).toBeGreaterThan(2);
    expect(slowest).toBeGreaterThan(8);
  });

  it("stays closed for nobody, and closes after a visitor", async () => {
    const game = await play(wall);
    hold(game, {}, 1);
    expect(game.doors.open(0, 1)).toBe(0);
    hold(game, { y: 1 }, 1.2);
    expect(game.doors.open(0, 1)).toBeGreaterThan(0.5);
    hold(game, { y: 1 }, 3);
    expect(game.doors.open(0, 1)).toBe(0);
    // It is solid again.
    const { ball, cast } = game.world;
    expect(cast(ball(0.2), vec(0, 1, -3), vec(0, 0, 6))).not.toBeNull();
  });

  it("never closes on somebody who stands in it", async () => {
    const game = await play({ ...wall, start: { at: vec(0, 0, 0.1), heading: 0 } });
    hold(game, {}, 20);
    expect(game.doors.open(0, 1)).toBe(1);
  });

  it("never pushes or catches a visitor who walks to and fro in it", async () => {
    const game = await play(wall);
    const random = randomFrom(3);
    for (let time = 0; time < 60; time += 0.3) {
      const before = feet(game);
      hold(game, { x: (random() - 0.5) * 0.4, y: before.z > 0 ? -1 : 1, run: random() > 0.5 }, 0.3);
      const { x, z } = feet(game);
      expect(Math.hypot(x - before.x, z - before.z)).toBeLessThan(8.7 * 0.3 + STEP * 9);
      // In the opening of the door there is always a way out.
      if (Math.abs(z) < 0.5) expect(game.doors.open(0, 1)).toBeGreaterThan(0);
    }
  });
});
