import { city } from "@/city/data/city";
import { roomInside } from "@/city/kit/coast";
import { EDGE_OF } from "@/city/kit/streets";
import { heightAt } from "@/city/kit/terrain";
import type { Game } from "@/sim/game";
import { cityLevel, entranceOf } from "@/sim/levels/city";
import { STEP } from "@/sim/loop";
import { createGear } from "@/sim/player/gear";
import { LEAPS, SPEED } from "@/sim/player/player";
import { vec } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet, hold, play, randomFrom, type Wish } from "../support/play";

/** Plays Shift: "down 0.1" holds it for that time, and "up 0.1" does not. The answer is the gear at the end. */
function shift(...parts: [state: "down" | "up", seconds: number][]) {
  const gear = createGear();
  let last = 0;
  for (const [state, seconds] of parts) {
    for (let i = 0; i < Math.round(seconds / STEP); i++)
      last = gear.step({
        pressed: state === "down" && i === 0,
        runs: state === "down",
        moves: true,
      });
  }
  return last;
}

describe("Shift on foot", () => {
  it("runs for as long as it is held", () => {
    expect(shift(["down", 0.1])).toBe(1);
    expect(shift(["down", 3])).toBe(1);
    expect(shift(["down", 3], ["up", 0.1])).toBe(0);
  });

  it("clicked once stays a run, clicked twice is the second speed, and three times a walk", () => {
    expect(shift(["down", 0.1], ["up", 2])).toBe(1);
    expect(shift(["down", 0.1], ["up", 2], ["down", 0.1], ["up", 5])).toBe(2);
    expect(
      shift(["down", 0.1], ["up", 1], ["down", 0.1], ["up", 1], ["down", 0.1], ["up", 1]),
    ).toBe(0);
  });

  it("clicked again soon after it was held is the second click", () => {
    expect(shift(["down", 2], ["up", 0.2], ["down", 0.1], ["up", 1])).toBe(2);
    expect(shift(["down", 2], ["up", 1], ["down", 0.1], ["up", 1])).toBe(1);
  });

  it("held at the second click lasts as long as it is held", () => {
    expect(shift(["down", 0.1], ["up", 0.1], ["down", 2])).toBe(2);
    expect(shift(["down", 0.1], ["up", 0.1], ["down", 2], ["up", 0.1])).toBe(0);
  });

  it("is forgotten by somebody who stands still, but not while it is held", () => {
    const gear = createGear();
    const step = (pressed: boolean, runs: boolean, moves: boolean, seconds: number) => {
      let last = 0;
      for (let i = 0; i < seconds / STEP; i++)
        last = gear.step({ pressed: pressed && !i, runs, moves });
      return last;
    };
    step(true, false, true, 0.1);
    expect(step(true, false, true, 1)).toBe(2);
    expect(step(false, false, false, 0.15)).toBe(2);
    step(false, false, false, 0.5);
    expect(step(false, false, true, 1)).toBe(0);
    step(true, true, false, 2);
    expect(step(false, true, true, 0.1)).toBe(1);
  });

  it("never stays when only a finger on the screen asked for a run", () => {
    const gear = createGear();
    const stick = (runs: boolean) => gear.step({ pressed: false, runs, moves: true });
    // Around the edge of the stick it goes on and off.
    for (let i = 0; i < 20; i++) expect(stick(i % 2 === 0)).toBe(i % 2 === 0 ? 1 : 0);
  });

  it("needs one press of the button on the screen from somebody who runs with a finger", () => {
    const gear = createGear();
    const step = (pressed: boolean, runs: boolean) => gear.step({ pressed, runs, moves: true });
    step(false, true);
    expect(step(true, true)).toBe(2);
    // The finger does not have to stay at the edge.
    for (let i = 0; i < 60; i++) expect(step(false, i % 20 < 10)).toBe(2);
    step(true, false);
    expect(step(false, false)).toBe(0);
  });
});

describe("the second speed", () => {
  it("is reached with two clicks, takes a moment, and ends softly", async () => {
    // On the street from the plaza to the east.
    const game = await play(cityLevel(() => false));
    game.teleport({ at: vec(50, 0, 2.5), heading: Math.PI / 2 });
    hold(game, { y: 1 }, 0.5);
    hold(game, { y: 1, faster: true }, STEP);
    hold(game, { y: 1 }, 0.3);
    expect(game.player.speed).toBeCloseTo(SPEED.run, 0);
    hold(game, { y: 1, faster: true }, STEP);
    hold(game, { y: 1 }, 0.1);
    expect(game.player.speed).toBeLessThan(SPEED.rush - 1.5);
    hold(game, { y: 1 }, 1.4);
    expect(game.player.speed).toBeCloseTo(SPEED.rush, 0);
    expect(game.player.rush).toBeGreaterThan(0.9);
    expect(game.player.motion).toBe("run");
  });

  /** On the street to the east, as fast as somebody can be on foot. */
  async function rushing() {
    const game = await play(cityLevel(() => false));
    game.teleport({ at: vec(50, 0, 2.5), heading: Math.PI / 2 });
    hold(game, { y: 1, faster: true }, STEP);
    hold(game, { y: 1 }, STEP);
    hold(game, { y: 1, faster: true }, STEP);
    hold(game, { y: 1 }, 1.6);
    expect(game.player.speed).toBeCloseTo(SPEED.rush, 0);
    return game;
  }

  it("ends in a slide, straight ahead, and then they stand", async () => {
    const game = await rushing();
    const before = feet(game);
    let slid = 0;
    let last = game.player.speed;
    hold(game, {}, 1.4, () => {
      if (game.player.motion === "slide") slid += STEP;
      expect(game.player.speed).toBeLessThanOrEqual(last + 1e-6);
      last = game.player.speed;
    });
    expect(slid).toBeGreaterThan(0.6);
    expect(slid).toBeLessThan(1);
    expect(game.player.speed).toBe(0);
    expect(game.player.motion).toBe("idle");
    const after = feet(game);
    expect(after.x - before.x).toBeGreaterThan(6);
    expect(after.x - before.x).toBeLessThan(11);
    expect(Math.abs(after.z - before.z)).toBeLessThan(0.1);
  });

  it("slides before they go back, and lets them run on at any moment", async () => {
    const game = await rushing();
    hold(game, { y: -1 }, 0.3);
    expect(game.player.motion).toBe("slide");
    expect(game.player.velocity.x).toBeGreaterThan(5);
    hold(game, { y: -1 }, 0.8);
    expect(game.player.velocity.x).toBeLessThan(-5);

    const other = await rushing();
    hold(other, {}, 0.3);
    expect(other.player.motion).toBe("slide");
    hold(other, { y: 1 }, STEP * 2);
    expect(other.player.motion).toBe("run");
  });

  it("is never needed to stop from a run", async () => {
    const game = await play(cityLevel(() => false));
    game.teleport({ at: vec(50, 0, 2.5), heading: Math.PI / 2 });
    hold(game, { y: 1, run: true }, 1.5);
    hold(game, {}, 0.5, () => expect(game.player.motion).not.toBe("slide"));
    expect(game.player.speed).toBe(0);
  });

  it(
    "goes through every open door, and becomes a run in the building",
    { timeout: 60_000 },
    async () => {
      const level = cityLevel();
      const game = await play(level);
      for (const building of level.buildings!) {
        // From here nothing stands in the way to any door.
        const start = entranceOf(building, 11);
        game.teleport(start);
        game.camera.reset(start.heading);
        hold(game, { y: 1 }, 0.05);
        hold(game, { y: 1, faster: true }, STEP);
        hold(game, { y: 1 }, 0.05);
        hold(game, { y: 1, faster: true }, STEP);
        let [slowest, fastest] = [Infinity, 0];
        hold(game, { y: 1 }, 1.3, () => {
          fastest = Math.max(fastest, game.player.speed);
          if (game.player.rush > 0.5 && !game.where) slowest = Math.min(slowest, game.player.speed);
        });
        const { id } = building.layout.building;
        expect(game.where?.building.layout.building.id, id).toBe(id);
        expect(fastest, id).toBeGreaterThan(SPEED.run + 2);
        expect(slowest, id).toBeGreaterThan(SPEED.run);
        hold(game, { y: 1 }, 0.5);
        expect(game.player.speed, id).toBeLessThan(SPEED.run + 0.5);
      }
    },
  );
});

describe("a long jump", () => {
  const street = async () => {
    const game = await play(cityLevel(() => false));
    game.teleport({ at: vec(50, 0, 2.5), heading: Math.PI / 2 });
    hold(game, {}, 0.1);
    return game;
  };
  /** Jumps, presses again after some time, and says how high and how far that went. */
  function jump(game: Game, wish: Wish, again: number | null) {
    const from = feet(game);
    let high = 0;
    const look = () => {
      const { x, y, z } = feet(game);
      high = Math.max(high, y - heightAt([x, -z]));
    };
    hold(game, { ...wish, jump: true }, again ?? 0.2, look);
    if (again !== null) hold(game, { ...wish, jump: true }, STEP, look);
    let seconds = 0;
    while (!game.player.grounded && seconds < 4) {
      hold(game, wish, STEP, look);
      seconds += STEP;
    }
    const to = feet(game);
    return { high, far: Math.hypot(to.x - from.x, to.z - from.z), seconds };
  }

  it("needs a second press in the air, and goes much further than a jump", async () => {
    const [one, other] = [await street(), await street()];
    const short = jump(one, { y: 1 }, null);
    const long = jump(other, { y: 1 }, 0.25);
    expect(short.high).toBeLessThan(1.4);
    expect(long.high).toBeGreaterThan(1.8);
    expect(long.high).toBeLessThan(2.9);
    expect(long.far).toBeGreaterThan(short.far * 2);
    expect(long.far).toBeGreaterThan(10);
  });

  it("goes ahead for somebody who stands, and only once in the air", async () => {
    const game = await street();
    hold(game, { jump: true }, 0.2);
    hold(game, { jump: true }, STEP);
    expect(game.player.motion).toBe("leap");
    expect(game.player.velocity.x).toBeCloseTo(LEAPS.least, 0);
    hold(game, {}, 0.2);
    const before = game.player.velocity.y;
    hold(game, { jump: true }, STEP);
    expect(game.player.velocity.y).toBeLessThan(before);
  });

  it("ends on the feet, wherever it leads", { timeout: 60_000 }, async () => {
    const game = await play(cityLevel());
    const random = randomFrom(5);
    for (let i = 0; i < 60; i++) {
      const [angle, r] = [random() * Math.PI * 2, 30 + random() * 225];
      game.teleport({
        at: vec(Math.sin(angle) * r, 0, Math.cos(angle) * r),
        heading: random() * 6,
      });
      game.camera.reset(random() * 6);
      hold(game, { y: 1, run: true }, 0.4);
      hold(game, { y: 1, run: true, jump: true }, 0.1 + random() * 0.4);
      hold(game, { y: 1, run: true, jump: true }, STEP);
      hold(game, { y: 1, run: true }, 2.5);
      hold(game, {}, 1.5);
      const { x, y, z } = feet(game);
      expect(y, `${i}`).toBeGreaterThan(heightAt([x, -z]) - 0.01);
      expect(roomInside([x, -z]), `${i}`).toBeGreaterThan(city.radius - EDGE_OF(city) - 0.2);
      expect(game.player.grounded, `${i} at ${x} ${y} ${z}`).toBe(true);
    }
  });

  it("does not happen in a building", async () => {
    const level = cityLevel();
    const game = await play(level);
    const start = entranceOf(level.buildings![0]!, 4);
    game.teleport(start);
    game.camera.reset(start.heading);
    hold(game, { y: 1 }, 1.4);
    expect(game.where).not.toBeNull();
    hold(game, { jump: true }, 0.2);
    hold(game, { jump: true }, 0.1);
    expect(game.player.motion).not.toBe("leap");
  });
});
