import { city } from "@/city/data/city";
import { roomInside } from "@/city/kit/coast";
import { EDGE_OF } from "@/city/kit/streets";
import { heightAt } from "@/city/kit/terrain";
import type { Game } from "@/sim/game";
import { cityLevel, entranceOf } from "@/sim/levels/city";
import { STEP } from "@/sim/loop";
import { createGear, type Gear } from "@/sim/player/gear";
import { LEAPS, SLIDES, SPEED } from "@/sim/player/player";
import { vec } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet, hold, play, randomFrom, type Wish } from "../support/play";

type Part = [state: "down" | "up", seconds: number];
/** Plays Shift: "down 0.1" holds it for that time, and "up 0.1" does not. The answer is the gear at the end. */
const shift = (...parts: Part[]) => shiftUpTo(3, ...parts);
function shiftUpTo(most: Gear, ...parts: Part[]) {
  const gear = createGear();
  let last = 0;
  for (const [state, seconds] of parts) {
    for (let i = 0; i < Math.round(seconds / STEP); i++)
      last = gear.step(
        { pressed: state === "down" && i === 0, runs: state === "down", moves: true },
        most,
      );
  }
  return last;
}

describe("Shift on foot", () => {
  it("runs for as long as it is held", () => {
    expect(shift(["down", 0.1])).toBe(1);
    expect(shift(["down", 3])).toBe(1);
    expect(shift(["down", 3], ["up", 0.1])).toBe(0);
  });

  const click: Part[] = [
    ["down", 0.1],
    ["up", 1],
  ];
  const clicks = (count: number) => Array.from({ length: count }, () => click).flat();
  it("is one speed more with each click, and after the third one a walk again", () => {
    for (const count of [1, 2, 3]) expect(shift(...clicks(count)), `${count}`).toBe(count);
    expect(shift(...clicks(4))).toBe(0);
    expect(shift(...clicks(5))).toBe(1);
  });

  it("has only the speeds of its place: two in a car, and one in a room", () => {
    expect(shiftUpTo(2, ...clicks(2))).toBe(2);
    expect(shiftUpTo(2, ...clicks(3))).toBe(0);
    expect(shiftUpTo(1, ...clicks(1))).toBe(1);
    expect(shiftUpTo(1, ...clicks(2))).toBe(0);
    expect(shiftUpTo(1, ["down", 2], ["up", 0.2], ...click)).toBe(1);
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
        last = gear.step({ pressed: pressed && !i, runs, moves }, 3);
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
    const stick = (runs: boolean) => gear.step({ pressed: false, runs, moves: true }, 3);
    // Around the edge of the stick it goes on and off.
    for (let i = 0; i < 20; i++) expect(stick(i % 2 === 0)).toBe(i % 2 === 0 ? 1 : 0);
  });

  it("needs one press of the button on the screen from somebody who runs with a finger", () => {
    const gear = createGear();
    const step = (pressed: boolean, runs: boolean) => gear.step({ pressed, runs, moves: true }, 3);
    step(false, true);
    expect(step(true, true)).toBe(2);
    // The finger does not have to stay at the edge.
    for (let i = 0; i < 60; i++) expect(step(false, i % 20 < 10)).toBe(2);
    step(true, false);
    expect(step(false, false)).toBe(3);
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

  /** On the street to the east, at the second speed. */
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

/** On the street to the east, before a first step. */
const street = async (x = 50) => {
  const game = await play(cityLevel(() => false));
  game.teleport({ at: vec(x, 0, 2.5), heading: Math.PI / 2 });
  hold(game, {}, 0.1);
  return game;
};
/** Clicks Shift so many times on the way, and goes on for a while. */
function clicksOn(game: Game, count: number, seconds: number, wish: Wish = { y: 1 }) {
  for (let i = 0; i < count; i++) {
    hold(game, { ...wish, faster: true }, STEP);
    hold(game, wish, STEP);
  }
  hold(game, wish, seconds);
}

describe("the third speed", () => {
  it("is reached with a third click, and is nearly half as fast again", async () => {
    const game = await street();
    clicksOn(game, 3, 2.4);
    expect(game.player.speed).toBeCloseTo(SPEED.flash, 0);
    expect(game.player.rush).toBe(1);
    expect(game.player.flash).toBeGreaterThan(0.95);
    hold(game, { y: 1, faster: true }, STEP);
    hold(game, { y: 1 }, 1.6);
    expect(game.player.speed).toBeCloseTo(SPEED.walk, 0);
  });

  it("stops in a slide that is not twice as long", async () => {
    const game = await street();
    clicksOn(game, 3, 2.4);
    const before = feet(game).x;
    let slid = 0;
    hold(game, {}, 1.6, () => (slid += Number(game.player.motion === "slide") * STEP));
    expect(game.player.speed).toBe(0);
    expect(feet(game).x - before).toBeLessThan(18);
    expect(slid).toBeGreaterThan(0.8);
    expect(slid).toBeLessThan(1.3);
    expect(SLIDES.to).toBeLessThan(SPEED.walk);
  });
});

describe("a drift", () => {
  /** On the wide beach, on the way to the east. */
  const beach = async () => {
    const game = await play(cityLevel(() => false));
    game.teleport({ at: vec(-60, heightAt([-60, -400]) + 0.02, 400), heading: Math.PI / 2 });
    game.camera.reset(Math.PI / 2);
    hold(game, {}, 0.1);
    return game;
  };
  it.each([1, -1])("begins in a bend at speed, to its side, and ends after it (%i)", async (x) => {
    const game = await beach();
    clicksOn(game, 2, 1.4);
    expect(game.player.drift).toBe(0);
    let [most, slowest] = [0, Infinity];
    const goes = Math.atan2(game.player.velocity.x, game.player.velocity.z);
    hold(game, { x }, 0.3, () => {
      most = Math.max(most, Math.abs(game.player.drift));
      slowest = Math.min(slowest, game.player.speed);
      // To the right is less than 0.
      if (game.player.drift) expect(Math.sign(game.player.drift)).toBe(-x);
      expect(game.player.motion).toBe("run");
    });
    expect(most).toBeGreaterThan(0.6);
    // They go around a bend, and do not lose their speed in it.
    expect(slowest).toBeGreaterThan(SPEED.rush * 0.75);
    const now = Math.atan2(game.player.velocity.x, game.player.velocity.z);
    expect(-x * (now - goes)).toBeGreaterThan(0.9);
    hold(game, { x }, 0.9);
    expect(game.player.drift).toBe(0);
  });

  it("comes with the mouse too, and never at a run", async () => {
    for (const [clicks, drifts] of [
      [1, false],
      [2, true],
    ] as const) {
      const game = await beach();
      clicksOn(game, clicks, 1.2);
      let most = 0;
      for (let i = 0; i < 30; i++) {
        game.camera.reset(game.camera.heading + 2.6 * STEP);
        hold(game, { y: 1 }, STEP);
        most = Math.max(most, game.player.drift);
      }
      expect(most > 0.5, `${clicks}`).toBe(drifts);
      if (!drifts) expect(most).toBe(0);
    }
  });
});

describe("a long jump", () => {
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
    expect(game.player.velocity.x).toBeCloseTo(LEAPS[0].least, 0);
    hold(game, {}, 0.2);
    // The third press is a somersault, and a fourth one is nothing.
    hold(game, { jump: true }, STEP);
    expect(game.player.motion).toBe("flip");
    expect(game.player.velocity.y).toBeCloseTo(LEAPS[1].up, 0);
    expect(game.player.velocity.x).toBeCloseTo(LEAPS[1].least, 0);
    hold(game, {}, 0.2);
    const before = game.player.velocity.y;
    hold(game, { jump: true }, STEP);
    expect(game.player.velocity.y).toBeLessThan(before);
  });

  it("goes higher and further with a third press", async () => {
    const [one, other] = [await street(), await street()];
    const long = jump(one, { y: 1 }, 0.25);
    const from = feet(other);
    let high = 0;
    const look = () => (high = Math.max(high, feet(other).y - from.y));
    for (let i = 0; i < 3; i++) hold(other, { y: 1, jump: true }, 0.3, look);
    while (!other.player.grounded) hold(other, { y: 1 }, STEP, look);
    expect(high).toBeGreaterThan(long.high + 1);
    // Every hedge and every unseen wall is higher than that.
    expect(high).toBeLessThan(6);
    expect(feet(other).x - from.x).toBeGreaterThan(long.far * 1.5);
  });

  it("never climbs a wall, however often somebody presses", async () => {
    const level = cityLevel();
    const game = await play(level);
    for (const building of level.buildings!.slice(0, 6)) {
      const start = entranceOf(building, 9);
      // Beside the door, against the facade.
      const side = { x: Math.cos(start.heading) * 5, z: -Math.sin(start.heading) * 5 };
      const at = vec(start.at.x + side.x, start.at.y, start.at.z + side.z);
      game.teleport({ at, heading: start.heading });
      game.camera.reset(start.heading);
      let high = 0;
      for (let i = 0; i < 40; i++)
        hold(game, { y: 1, jump: true }, 0.12, () => {
          high = Math.max(high, feet(game).y - at.y);
        });
      expect(high, building.layout.building.id).toBeLessThan(6.5);
    }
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
      if (i % 2) clicksOn(game, 3, 0.8);
      hold(game, { y: 1, run: true, jump: true }, 0.1 + random() * 0.4);
      hold(game, { y: 1, run: true, jump: true }, 0.1 + random() * 0.4);
      // Half of them jump a third time.
      if (i % 4 > 1) hold(game, { y: 1, run: true, jump: true }, STEP);
      hold(game, { y: 1, run: true }, 2.5);
      hold(game, {}, 2.5);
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
