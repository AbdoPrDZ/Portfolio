import { createBlocks, type Blocks } from "@/sim/car/blocks";
import { CAR, createCarBody, DRIFT, NO_PEDALS, PACE, ROUND, type Pedals } from "@/sim/car/body";
import { STEP } from "@/sim/loop";
import type { StopId } from "@/city/kit/roads";
import type { Game } from "@/sim/game";
import { cityLevel } from "@/sim/levels/city";
import { add, direction, groundDistance, headingTo, place, turnBetween, vec } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet, hold, play, randomFrom, walkTo } from "../support/play";

const level = cityLevel();
const blocks = createBlocks(level.traffic!.solids, level.ground);
const land = level.ground!;

/** Nothing of the car is inside something, and it stands on dry ground. */
function expectClean(game: Game, about = "") {
  const { body } = game.cars!.mine!;
  for (const { x, z } of body.rounds) {
    expect(blocks.push(x, z, ROUND - 0.12), `${about} at ${x} ${z}`).toBeNull();
    expect(land.water(x, z)).toBeLessThan(0.75);
  }
  expect(body.at.y).toBeCloseTo(land.height(body.at.x, body.at.z), 0);
}

async function inCar(id = "p") {
  const game = await play(level);
  const cars = game.cars!;
  const car = cars.all.find((one) => one.id === id)!;
  const { at, heading } = car.body;
  const beside = {
    x: at.x + Math.cos(heading) * 2.4,
    y: at.y,
    z: at.z - Math.sin(heading) * 2.4,
  };
  game.teleport({ at: beside, heading: headingTo(beside, at) });
  hold(game, {}, 0.2);
  expect(game.offer?.id).toBe(`car.${id}`);
  game.interact();
  settle(game);
  expect(cars.mine?.id).toBe(id);
  return { game, cars, car };
}

/** Until nobody is on the way into a car or out of it. Says how many seconds that took. */
function settle(game: Game, most = 4) {
  let seconds = 0;
  do {
    hold(game, {}, STEP);
    seconds += STEP;
  } while (game.cars!.boards && seconds < most);
  expect(seconds, "gets in or out in time").toBeLessThan(most);
  return seconds;
}

describe("getting in and out", () => {
  it("works at the first car, which the visitor sees from where they begin", async () => {
    const game = await play(level);
    const car = game.cars!.all.find(({ id }) => id === "p")!;
    const [start, heading] = [feet(game), game.player.view().heading];
    expect(groundDistance(start, car.body.at)).toBeLessThan(16);
    expect(Math.abs(turnBetween(heading, headingTo(start, car.body.at)))).toBeLessThan(1.2);
    // The visitor cannot walk through it.
    walkTo(game, car.body.at, { seconds: 6 });
    expect(groundDistance(feet(game), car.body.at)).toBeGreaterThan(CAR.side);
    expect(game.offer?.id).toBe("car.p");
    game.interact();
    settle(game);
    hold(game, {}, 0.6);
    expect(game.player.motion).toBe("drive");
    expect(groundDistance(feet(game), car.body.at)).toBeLessThan(0.5);
    game.interact();
    settle(game);
    hold(game, {}, 0.4);
    expect(game.cars!.mine).toBeNull();
    expect(game.player.motion).toBe("idle");
    const away = groundDistance(feet(game), car.body.at);
    expect(away).toBeGreaterThan(CAR.side + 0.3);
    expect(away).toBeLessThan(4);
    walkTo(game, start, { seconds: 8 });
    expect(groundDistance(feet(game), start)).toBeLessThan(0.5);
  });

  it("goes through an open door, from every side of the car", async () => {
    for (const [name, x, z] of [
      ["left", 2.4, 0],
      ["right", -2.4, 0],
      ["front", 0.4, CAR.front + 1.2],
      ["back", 0.4, CAR.rear - 1.2],
    ] as const) {
      const game = await play(level);
      const cars = game.cars!;
      const car = cars.all.find(({ id }) => id === "p")!;
      const beside = place(vec(x, 0.05, z), car.body.at, car.body.heading);
      game.teleport({ at: beside, heading: headingTo(beside, car.body.at) });
      hold(game, {}, 0.2);
      expect(game.offer?.id, name).toBe("car.p");
      game.interact();
      let widest = 0;
      const did = new Set<string>();
      for (let time = 0; time < 4 && (cars.boards || time < 0.1); time += STEP) {
        hold(game, {}, STEP);
        did.add(game.player.motion);
        widest = Math.max(widest, car.doors.left.now, car.doors.right.now);
      }
      expect(widest, name).toBe(1);
      expect(did, name).toContain("getIn");
      hold(game, {}, 0.6);
      // Both doors are closed before anybody can drive away with an open one.
      expect([car.doors.left.now, car.doors.right.now], name).toEqual([0, 0]);
      expect(cars.mine, name).toBe(car);
      game.interact();
      expect(settle(game), name).toBeLessThan(2.2);
      hold(game, {}, 0.6);
      expect(cars.holds, name).toBe(false);
      expect(blocks.isFree(feet(game).x, feet(game).z, 0.3), name).toBe(true);
      expect([car.doors.left.now, car.doors.right.now], name).toEqual([0, 0]);
    }
  });

  it("is faster for somebody who already wants to drive", async () => {
    const times = [];
    for (const wish of [{}, { y: 1 }]) {
      const game = await play(level);
      const car = game.cars!.all.find(({ id }) => id === "p")!;
      const beside = place(vec(2.4, 0.05, 0), car.body.at, car.body.heading);
      game.teleport({ at: beside, heading: headingTo(beside, car.body.at) });
      hold(game, {}, 0.2);
      game.interact();
      let time = 0;
      do {
        hold(game, wish, STEP);
        time += STEP;
      } while (game.cars!.boards && time < 5);
      times.push(time);
    }
    expect(times[1]!).toBeLessThan(times[0]! * 0.75);
  });

  it("stops first, also at the highest speed", async () => {
    const { game, cars } = await inCar("b");
    cars.go("p");
    hold(game, {}, 9);
    expect(Math.abs(cars.mine!.body.speed)).toBeGreaterThan(9);
    game.interact();
    hold(game, {}, 3);
    expect(cars.mine).toBeNull();
    expect(game.player.motion).toBe("idle");
  });

  it("leaves nobody in a car when they are put somewhere else", async () => {
    const { game, cars, car } = await inCar();
    game.teleport({ at: { x: 60, y: 2, z: 0 }, heading: 0 });
    hold(game, {}, 0.5);
    expect(cars.mine).toBeNull();
    expect(game.player.motion).not.toBe("drive");
    expect(groundDistance(feet(game), car.body.at)).toBeGreaterThan(20);
  });
});

describe("driving", () => {
  it("is quick on the road, slower on grass, and stops when the visitor lets go", async () => {
    const { game, cars } = await inCar("b");
    cars.go("a");
    hold(game, {}, 8);
    // On the straight street to the plaza the visitor drives themselves.
    cars.stop();
    const { body } = cars.mine!;
    hold(game, { y: 1 }, 1.2);
    expect(body.speed).toBeGreaterThan(12);
    expect(body.speed).toBeLessThanOrEqual(PACE.road[0] + 0.01);
    hold(game, { y: -1 }, 1.6);
    expect(body.speed).toBeLessThan(2);
    hold(game, { y: -1 }, 1.5);
    expect(body.speed).toBeLessThan(-3);
    hold(game, {}, 5);
    expect(body.speed).toBe(0);
  });

  it("turns to the side of the key, forwards and backwards", async () => {
    const { game, cars } = await inCar("a");
    const { body } = cars.mine!;
    const start = body.heading;
    hold(game, { x: 1, y: 1 }, 0.8);
    expect(turnBetween(start, body.heading)).toBeLessThan(-0.1);
    hold(game, { jump: true }, 0.1);
    hold(game, {}, 3);
    const middle = body.heading;
    hold(game, { x: 1, y: -1 }, 1);
    expect(turnBetween(middle, body.heading)).toBeGreaterThan(0.1);
  });

  /** On the long street to the plaza, at the speed at which a car drives by itself. */
  async function onTheStreet() {
    const { game, cars } = await inCar("b");
    cars.go("a");
    hold(game, {}, 7);
    cars.stop();
    return { game, body: cars.mine!.body };
  }

  it("goes much faster with the turbo", async () => {
    const { game, body } = await onTheStreet();
    let fastest = 0;
    hold(game, { y: 1, run: true }, 4, () => (fastest = Math.max(fastest, body.speed)));
    expect(fastest).toBeGreaterThan(PACE.road[0] + 7);
    expect(fastest).toBeLessThanOrEqual(PACE.road[1]);
  });

  /** At the beginning of the longest straight street. */
  async function onTheLongStreet() {
    const { game, cars } = await inCar("b");
    const { body } = cars.mine!;
    body.put({ at: vec(-218, 0, 0), heading: Math.PI / 2 });
    return { game, cars, body };
  }

  it("has three speeds: one click is the turbo, two are the extra turbo, and three end it", async () => {
    const { game, body } = await onTheLongStreet();
    const click = (seconds: number) => {
      hold(game, { y: 1, faster: true }, STEP);
      hold(game, { y: 1 }, seconds);
    };
    hold(game, { y: 1 }, 1);
    expect(body.boost).toBe(0);
    click(0.2);
    expect(body.boost).toBe(1);
    click(2.4);
    expect(body.boost).toBe(2);
    // The straight street is long enough to reach it.
    expect(body.speed).toBeGreaterThan(PACE.road[1] + 5);
    expect(body.speed).toBeLessThanOrEqual(PACE.road[2]);
    click(0.1);
    expect(body.boost).toBe(0);
  });

  it("keeps the extra turbo for as long as the driver wants", async () => {
    const { game, body } = await onTheLongStreet();
    for (let i = 0; i < 2; i++) {
      hold(game, { y: 1, faster: true }, STEP);
      hold(game, { y: 1 }, STEP);
    }
    // Sooner or later it stands at a wall, and the driver still gives gas.
    hold(game, { y: 1 }, 40, () => expect(body.boost).toBe(2));
    // Without gas it rests, and with gas it goes on.
    hold(game, {}, 0.1);
    expect(body.boost).toBe(0);
    hold(game, { y: 1 }, 0.1);
    expect(body.boost).toBe(2);
  });

  it("stops on its line with the handbrake", async () => {
    const { game, body } = await onTheStreet();
    hold(game, { y: 1 }, 0.4);
    const { heading } = body;
    hold(game, { jump: true }, 0.2);
    expect(body.marks.rear).toBeGreaterThan(0.5);
    hold(game, { jump: true }, 1.2);
    expect(body.speed).toBe(0);
    expect(Math.abs(turnBetween(heading, body.heading))).toBeLessThan(0.02);
    expect(body.marks.rear).toBe(0);
  });

  it("lets the visitor out in the middle of a drift", async () => {
    const { game, body } = await onTheStreet();
    hold(game, { y: 1 }, 0.5);
    hold(game, { x: 1, y: 1, jump: true }, 0.4);
    expect(body.drifts).toBe(true);
    game.interact();
    hold(game, { x: 1, y: 1, jump: true }, 2.6);
    expect(game.cars!.mine).toBeNull();
    expect(body.speed).toBeLessThan(0.4);
  });

  it.each([1, 2, 3, 4, 5, 6])(
    "never ends inside something, in the water or without a way out (driver %i)",
    async (seed) => {
      const random = randomFrom(seed * 77);
      // Two of them begin at the sea.
      const id = seed > 4 ? "sea" : level.traffic!.roads.parking[seed]!.id;
      const { game, cars } = await inCar(id);
      let fastest = 0;
      for (let round = 0; round < 26; round++) {
        const wish = {
          x: Math.sign(random() - 0.5) * Number(random() < 0.55),
          y: random() < 0.78 ? 1 : -1,
          run: random() < 0.4,
          jump: random() < 0.3,
        };
        // Some of them click for the turbo and the extra turbo.
        for (let clicks = Math.floor(random() * 3); clicks > 0; clicks--)
          hold(game, { ...wish, run: false, faster: true }, STEP * 2);
        hold(game, wish, 0.6 + random() * 3, () => {
          fastest = Math.max(fastest, cars.mine!.body.speed);
          expectClean(game, `round ${round}`);
        });
        if (round % 5) continue;
        // Wherever this driver is, they can get out, walk, and get in again.
        game.interact();
        hold(game, {}, 2.6);
        expect(cars.mine, `round ${round}`).toBeNull();
        const from = feet(game);
        expect(land.water(from.x, from.z)).toBeLessThan(1);
        const { body } = cars.all.find(
          ({ body }) => groundDistance(body.at, from) < CAR.front + 9,
        )!;
        expect(blocks.push(from.x, from.z, 0.28)).toBeNull();
        walkTo(game, body.at, { seconds: 5 });
        expect(game.offer?.id, `round ${round}`).toMatch(/^car\./);
        game.interact();
        hold(game, {}, 0.6);
        expect(cars.mine).not.toBeNull();
      }
      expect(fastest).toBeGreaterThan(PACE.road[0]);
    },
  );
});

describe("a drift", () => {
  /** On open ground, at about 13 m/s. */
  function onOpenGround(isPaved = true) {
    const open = { push: () => null, isFree: () => true } as unknown as Blocks;
    const start = { at: vec(), heading: 0 };
    const body = createCarBody(start, { blocks: open, land: null, isPaved: () => isPaved });
    const keep = (pedals: Partial<Pedals>, seconds: number, each?: () => void) => {
      for (let i = 0; i < Math.round(seconds / STEP); i++) {
        body.begin();
        body.drive({ ...NO_PEDALS, gas: 1, ...pedals });
        each?.();
      }
    };
    keep({}, 2.1);
    return { body, keep };
  }

  it.each([1, -1])("begins with the handbrake in a bend, and is caught again (%i)", (steer) => {
    const { body, keep } = onOpenGround();
    keep({ steer, hand: true }, 0.45);
    expect(body.drifts).toBe(true);
    // To the right the nose looks to the right of where the car goes, and the front wheels look back.
    expect(-steer * body.slip).toBeGreaterThan(0.35);
    expect(steer * body.steer).toBeGreaterThan(0.1);
    expect(body.speed).toBeGreaterThan(11);
    expect(body.marks.rear).toBeGreaterThan(0.8);
    expect(body.marks.rear).toBeGreaterThan(body.marks.front);
    expect(body.bump).toBe(0);
    keep({ steer: -steer }, 0.3);
    keep({}, 0.6);
    expect(body.drifts).toBe(false);
    expect(Math.abs(body.slip)).toBeLessThan(0.02);
    expect(body.speed).toBeGreaterThan(11);
    expect(body.marks.rear).toBeLessThan(0.05);
  });

  it("goes on with gas and the steering wheel, turns tighter, and never spins around", () => {
    const turned = (hand: boolean) => {
      const { body, keep } = onOpenGround();
      keep({ steer: 1, hand }, 0.3);
      const start = body.heading - body.slip;
      keep({ steer: 1 }, 3, () => {
        expect(Math.abs(body.slip)).toBeLessThanOrEqual(DRIFT.most);
        expect(body.drifts).toBe(hand);
      });
      return Math.abs(body.heading - body.slip - start);
    };
    expect(turned(true)).toBeGreaterThan(turned(false) * 1.3);
  });

  it("needs speed: a slow car with the handbrake only stops", () => {
    const { body, keep } = onOpenGround();
    keep({ gas: 0 }, 8);
    expect(body.speed).toBeLessThan(DRIFT.from);
    keep({ gas: 0, steer: 1, hand: true }, 0.6);
    expect(body.speed).toBe(0);
    expect(body.slip).toBe(0);
  });

  it("leaves the way of all wheels on grass, and none on a street", () => {
    expect(onOpenGround(false).body.marks.front).toBeGreaterThan(0.2);
    expect(onOpenGround().body.marks).toEqual({ front: 0, rear: 0 });
  });
});

describe("a car that drives by itself", () => {
  const stops = level.traffic!.roads.stops.map(({ id }) => id);

  it.each([
    ["p", ["a", "lake", "e", "sea", "p"]],
    ["f", ["d", "p", "b", "c", "f"]],
  ] as [string, StopId[]][])("brings the visitor from %s to %s", async (from, goals) => {
    const { game, cars } = await inCar(from);
    for (const goal of goals) {
      expect(stops).toContain(goal);
      cars.go(goal);
      let time = 0;
      let last = { at: cars.mine!.body.at, speed: 0 };
      while (cars.trip?.state !== "there" && time < 90) {
        hold(game, {}, 0.1, () => {
          const { at, speed } = cars.mine!.body;
          // It never jumps.
          expect(groundDistance(at, last.at)).toBeLessThan(0.5);
          last = { at, speed };
        });
        expectClean(game, goal);
        time += 0.1;
      }
      expect(cars.trip?.state, goal).toBe("there");
      expect(time).toBeLessThan(75);
      hold(game, {}, 0.05);
      expect(cars.mine!.body.speed).toBe(0);
    }
    game.interact();
    hold(game, {}, 1);
    expect(cars.mine).toBeNull();
  });

  it("gives the wheel back as soon as the visitor steers", async () => {
    const { game, cars } = await inCar("b");
    cars.go("p");
    hold(game, {}, 6);
    expect(cars.trip?.state).toBe("goes");
    hold(game, { x: 1 }, 0.1);
    expect(cars.trip).toBeNull();
    hold(game, { y: 1 }, 0.5);
    expect(cars.mine!.body.speed).toBeGreaterThan(3);
  });

  it("drives around a car that the visitor left in the way", async () => {
    const { game, cars, car } = await inCar("b");
    // Left on the lane that leads out of the square, where the next car has to pass.
    cars.go("p");
    hold(game, {}, 5);
    game.interact();
    hold(game, {}, 3);
    expect(cars.mine).toBeNull();
    // Another one comes to a place some metres behind it.
    const other = cars.all.find(({ id }) => id === "p")!;
    const behind = direction(car.body.heading);
    const at = add(car.body.at, behind, -13);
    other.body.put({ at, heading: car.body.heading });
    const beside = add(at, vec(behind.z, 0.1, -behind.x), 2.2);
    game.teleport({ at: beside, heading: headingTo(beside, at) });
    hold(game, {}, 0.3);
    expect(game.offer?.id).toBe("car.p");
    game.interact();
    hold(game, {}, 0.6);
    cars.go("p");
    let time = 0;
    while (cars.trip?.state !== "there" && time < 70) {
      hold(game, {}, 0.1);
      time += 0.1;
      for (const a of cars.mine!.body.rounds)
        for (const b of car.body.rounds)
          expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(ROUND * 2 - 0.2);
    }
    expect(cars.trip?.state).toBe("there");
  });

  it("goes home when nobody needs it and nobody looks", async () => {
    const { game, cars, car } = await inCar("b");
    cars.go("p");
    hold(game, {}, 7);
    game.interact();
    hold(game, {}, 3);
    expect(groundDistance(car.body.at, car.home.at)).toBeGreaterThan(20);
    game.teleport({ at: { x: -120, y: 3, z: 0 }, heading: -Math.PI / 2 });
    game.camera.reset(-Math.PI / 2);
    hold(game, {}, 0.5);
    expect(groundDistance(car.body.at, car.home.at)).toBeLessThan(0.1);
    expect(cars.mine).toBeNull();
  });
});
