import { GROUND, PLACES, playground, SLOPES } from "@/sim/levels/playground";
import type { Level } from "@/sim/levels/level";
import type { Game } from "@/sim/game";
import { STEP } from "@/sim/loop";
import { NO_INTENT, SPEED, VISITOR } from "@/sim/player/player";
import { groundDistance, vec } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet, hold, play, randomFrom, walkTo } from "../support/play";

const NORTH = Math.PI;
const SOUTH = 0;
const at = (place: { x: number; y: number; z: number }, heading = SOUTH): Level => ({
  ...playground,
  start: { at: place, heading },
});

describe("walking", () => {
  it("starts and stops smoothly, and reaches the speed of a walk and of a run", async () => {
    const game = await play(playground);
    hold(game, { y: 1 }, STEP * 2);
    expect(game.player.speed).toBeGreaterThan(0.2);
    expect(game.player.speed).toBeLessThan(SPEED.walk * 0.7);
    hold(game, { y: 1 }, 1);
    expect(game.player.speed).toBeCloseTo(SPEED.walk, 1);
    expect(game.player.motion).toBe("walk");
    hold(game, { y: 1, run: true }, 0.8);
    expect(game.player.speed).toBeCloseTo(SPEED.run, 1);
    expect(game.player.motion).toBe("run");

    const before = feet(game);
    hold(game, {}, 0.8);
    expect(game.player.speed).toBe(0);
    expect(game.player.motion).toBe("idle");
    expect(groundDistance(before, feet(game))).toBeLessThan(0.8);
    const rest = feet(game);
    hold(game, {}, 5);
    expect(groundDistance(rest, feet(game))).toBeLessThan(0.001);
  });

  it("goes where the camera looks, and turns the visitor that way", async () => {
    const game = await play(playground);
    game.camera.reset(Math.PI / 2);
    hold(game, { y: 1 }, 1);
    expect(feet(game).x).toBeGreaterThan(2);
    expect(game.player.view().heading).toBeCloseTo(Math.PI / 2, 1);

    // Seen from behind, looking along +x, the right-hand side is +z.
    const middle = feet(game);
    hold(game, { x: 1 }, 1);
    expect(feet(game).z - middle.z).toBeGreaterThan(2);
    expect(Math.abs(feet(game).x - middle.x)).toBeLessThan(0.6);
  });

  it("is not faster on the diagonal", async () => {
    const game = await play(playground);
    hold(game, { x: 1, y: 1 }, 1);
    expect(game.player.speed).toBeCloseTo(SPEED.walk, 1);
  });

  it("gives the same result at 30 and at 120 pictures a second", async () => {
    const [slow, fast] = [await play(playground), await play(playground)];
    for (const [game, frame] of [
      [slow, 1 / 30],
      [fast, 1 / 120],
    ] as const) {
      hold(game, { y: 1, run: true }, 1, undefined, frame);
      hold(game, { x: 1, y: 0.4, jump: true }, 1, undefined, frame);
      hold(game, {}, 1, undefined, frame);
    }
    const [a, b] = [feet(slow), feet(fast)];
    expect(groundDistance(a, b)).toBeLessThan(0.1);
    expect(a.y).toBeCloseTo(b.y, 2);
  });
});

describe("slopes and stairs", () => {
  it.each(SLOPES.map((slope, i) => [slope, i]))("a slope of %i degrees", async (slope, i) => {
    const game = await play(at(PLACES.ramps[i!]!));
    let highest = 0;
    hold(game, { y: 1 }, 4, () => (highest = Math.max(highest, feet(game).y)));
    if (slope! > 50) expect(highest).toBeLessThan(0.3);
    else expect(highest).toBeCloseTo(Math.min(3, Math.tan((slope! * Math.PI) / 180) * 7), 1);
  });

  it("does not slide while standing on a slope", async () => {
    const game = await play(at(PLACES.ramps[1]!));
    hold(game, { y: 1 }, 1);
    hold(game, {}, 0.5);
    const rest = feet(game);
    expect(rest.y).toBeGreaterThan(0.5);
    hold(game, {}, 10);
    expect(groundDistance(rest, feet(game))).toBeLessThan(0.01);
    expect(feet(game).y).toBeCloseTo(rest.y, 2);
    expect(game.player.grounded).toBe(true);
  });

  it.each([false, true])(
    "goes up and down the stairs without leaving them, running: %s",
    async (run) => {
      const game = await play(at(PLACES.stairs));
      let inAir = 0;
      const watch = () => (inAir += game.player.grounded ? 0 : 1);
      hold(game, { y: 1, run }, 10 / (run ? SPEED.run : SPEED.walk), watch);
      expect(feet(game).y).toBeCloseTo(3, 1);
      game.camera.reset(NORTH);
      hold(game, { y: 1, run }, 11 / (run ? SPEED.run : SPEED.walk), watch);
      expect(feet(game).y).toBeCloseTo(0, 1);
      expect(inAir).toBeLessThan(6);
    },
  );

  it("takes small steps, and jumps on a high one", async () => {
    for (const [i, height] of [0.15, 0.3, 0.6].entries()) {
      const { x } = PLACES.steps[i]!;
      const game = await play(at(vec(x, 0, -6), NORTH));
      hold(game, { y: 1 }, 1);
      expect(feet(game).y).toBeCloseTo(height > 0.5 ? 0 : height, 1);
      if (height > 0.5) {
        hold(game, { y: 1, jump: true }, 0.7);
        expect(feet(game).y).toBeCloseTo(height, 1);
      }
    }
  });
});

describe("jumping", () => {
  it("rises about a metre, and lands", async () => {
    const game = await play(playground);
    let highest = 0;
    hold(game, { jump: true }, 0.2);
    expect(game.player.motion).toBe("jump");
    hold(game, {}, 0.8, () => (highest = Math.max(highest, feet(game).y)));
    expect(highest).toBeGreaterThan(0.9);
    expect(highest).toBeLessThan(1.3);
    expect(feet(game).y).toBeCloseTo(0, 1);
    expect(game.player.grounded).toBe(true);
  });

  it("stops at a low ceiling and comes down at once", async () => {
    const game = await play(at(PLACES.low));
    let highest = 0;
    let steps = 0;
    hold(game, { jump: true }, 1, () => {
      highest = Math.max(highest, feet(game).y);
      if (!game.player.grounded) steps++;
    });
    expect(highest + VISITOR.height).toBeLessThan(2.12);
    expect(steps * STEP).toBeLessThan(0.4);
    expect(feet(game).y).toBeCloseTo(0, 1);
  });

  it("jumps again in the air twice, and never more", async () => {
    const game = await play(playground);
    hold(game, { jump: true }, 0.3);
    hold(game, { jump: true }, 0.3);
    const second = feet(game).y;
    expect(second).toBeGreaterThan(1.8);
    hold(game, { jump: true }, 0.45);
    const third = feet(game).y;
    expect(third).toBeGreaterThan(second + 1);
    hold(game, { jump: true }, 0.6);
    expect(feet(game).y).toBeLessThan(third);
  });
});

describe("walls", () => {
  it("walks through a door of 0.9 m and out again", async () => {
    const game = await play(at(PLACES.door, NORTH));
    expect(walkTo(game, PLACES.house)).toBe(true);
    expect(walkTo(game, PLACES.door)).toBe(true);
  });

  it("stays in a room after running into its corners for one minute", async () => {
    const game = await play(at(PLACES.house));
    const corners = [vec(-17, 0, -15), vec(-7, 0, -15), vec(-17, 0, -7), vec(-7, 0, -15)];
    for (let time = 0; time < 60; time += 1) {
      walkTo(game, corners[time % corners.length]!, { run: true, seconds: 0.9 });
      hold(game, { y: 1, run: true, jump: true }, 0.1);
      const { x, y, z } = feet(game);
      expect(x).toBeGreaterThan(-16);
      expect(x).toBeLessThan(-8);
      expect(z).toBeGreaterThan(-14);
      expect(z).toBeLessThan(-5.5);
      expect(y).toBeGreaterThan(-0.05);
    }
  });

  it("finds no way through a wall or the ground with random keys for ten minutes", async () => {
    const random = randomFrom(4);
    const starts = [
      playground.start.at,
      PLACES.house,
      PLACES.low,
      PLACES.upstairs,
      PLACES.steps[1]!,
    ];
    for (const start of starts) {
      const game = await play(at(start));
      for (let time = 0; time < 120; time += 0.5) {
        game.camera.reset(random() * Math.PI * 2);
        hold(
          game,
          { x: random() * 2 - 1, y: 1, run: random() > 0.3, jump: random() > 0.5 },
          0.5,
          () => {
            const { x, y, z } = feet(game);
            if (Math.max(Math.abs(x), Math.abs(z)) > GROUND / 2 || y < -0.05 || y > 11) {
              throw new Error(`Left the playground at ${x}, ${y}, ${z}`);
            }
          },
        );
        const { x, y, z } = feet(game);
        // Above the height of a step, a person is never inside something solid.
        const middle = vec(x, y + 1.05, z);
        const free = game.world.isFree(game.world.capsule(0.25, 1.15), middle);
        expect(free, `${x}, ${y}, ${z}`).toBe(true);
      }
    }
  });

  it("puts the visitor back after a fall out of the world", async () => {
    const game = await play({ ...playground, solids: playground.solids.slice(0, 1) });
    hold(game, { y: 1, run: true }, 10);
    const { y } = feet(game);
    expect(y).toBeGreaterThan(-11);
    hold(game, {}, 3);
    expect(feet(game).y).toBeCloseTo(0, 1);
  });
});

describe("the camera", () => {
  const distance = (game: Game) => game.camera.reach;

  it("stands behind the visitor", async () => {
    const game = await play(at(vec(3.2, 0, 3)));
    hold(game, {}, 2);
    expect(game.camera.at.z).toBeLessThan(feet(game).z - 4);
    expect(game.camera.at.y).toBeGreaterThan(1.5);
    expect(distance(game)).toBeCloseTo(5.2, 1);
  });

  it("comes closer in front of a wall at once, and goes back slowly", async () => {
    const game = await play(at(vec(0, 0, -21)));
    hold(game, {}, STEP);
    expect(distance(game)).toBeLessThan(1);
    hold(game, { y: 1 }, 0.5);
    const early = distance(game);
    expect(early).toBeLessThan(3);
    hold(game, { y: 1 }, 3);
    expect(distance(game)).toBeGreaterThan(5);
  });

  it("is never inside a wall, wherever the visitor looks", async () => {
    const random = randomFrom(9);
    const game = await play(at(PLACES.house));
    for (let i = 0; i < 600; i++) {
      game.frame(STEP, {
        intent: { ...NO_INTENT, move: { x: random() - 0.5, y: 1 }, run: true },
        look: { turn: random() - 0.5, tilt: (random() - 0.5) * 0.2, zoom: 0 },
      });
      const { x, y, z } = game.camera.at;
      expect(x).toBeGreaterThan(-15.85);
      expect(x).toBeLessThan(-8.15);
      expect(z).toBeGreaterThan(-13.85);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(3);
    }
  });

  it("turns behind a visitor who walks to the side, but not behind one who comes closer", async () => {
    const side = await play(at(vec(0, 0, -10)));
    side.camera.follow(true);
    hold(side, {}, 2);
    hold(side, { x: 1 }, 1.5);
    expect(side.camera.heading).toBeLessThan(-0.8);

    const toward = await play(at(vec(0, 0, 10)));
    toward.camera.follow(true);
    hold(toward, {}, 2);
    hold(toward, { y: -1 }, 2);
    expect(Math.abs(toward.camera.heading)).toBeLessThan(0.01);
  });

  it("stands still while the visitor reads a panel", async () => {
    const game = await play(playground);
    game.halted = true;
    hold(game, { y: 1, run: true }, 1);
    expect(groundDistance(feet(game), playground.start.at)).toBeLessThan(0.01);
  });
});
