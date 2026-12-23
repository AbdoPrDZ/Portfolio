import { createBlocks } from "@/sim/car/blocks";
import { PACE, ROUND } from "@/sim/car/body";
import { obstacles } from "@/city/kit/free";
import type { Area } from "@/sim/crowd/area";
import { createCitizen, type Around, type Citizen } from "@/sim/crowd/citizen";
import { roomsOf } from "@/sim/crowd/rooms";
import type { Game } from "@/sim/game";
import { cityLevel } from "@/sim/levels/city";
import { STEP } from "@/sim/loop";
import { standingIn } from "@/sim/nav/standing";
import { wayAlong } from "@/sim/nav/way";
import { groundDistance, headingTo, place, turnBetween, vec, type Vec3 } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet, hold, play, randomFrom } from "../support/play";

const level = cityLevel();
const blocks = createBlocks(level.traffic!.solids, level.ground);
const lanes = level.traffic!.roads.lanes.flatMap(({ points }) =>
  points.map(([x, y]) => vec(x, 0, -y)),
);
const outside = (game: Game) =>
  game.crowd.people.filter(({ room }) => room === 0).map(({ citizen }) => citizen);
const inside = (game: Game) =>
  game.crowd.people.filter(({ room }) => room === 1).map(({ citizen }) => citizen);
const doorOf = (id: string) => {
  const { layout, ground } = level.buildings!.find(({ layout }) => layout.building.id === id)!;
  return { layout, ground };
};
/** On the way to a bench, or from it, they are nearer to things than anybody would walk past them. */
const isAtSeat = (one: Citizen, area: Area, far = 0.9) =>
  one.seat !== null ||
  area.seats.some(({ front, gate }) =>
    [front, gate].some((at) => groundDistance(at, one.body.at) < far),
  );

describe("in the streets", () => {
  it("they are everywhere where the visitor goes, on free and dry ground, and never stand on a lane", async () => {
    const game = await play(level);
    const { walks } = game.crowd;
    const random = randomFrom(5);
    const did = new Set<string>();
    for (const { at } of [level.start, ...level.traffic!.roads.stops].map((stop) =>
      "at" in stop ? stop : { at: laneEnd(stop.nodes[0]!) },
    )) {
      game.teleport({
        at: vec(at.x, level.ground!.height(at.x, at.z), at.z),
        heading: random() * 6,
      });
      hold(game, {}, 0.1);
      expect(outside(game).length).toBeGreaterThan(5);
      hold(game, {}, 24, () => {
        if (random() > 0.1) return;
        for (const one of outside(game)) {
          const { x, z } = one.body.at;
          did.add(one.talk ? `${one.doing} and talk` : one.doing);
          expect(level.ground!.water(x, z)).toBeLessThan(0.1);
          if (!isAtSeat(one, walks!.area)) expect(blocks.isFree(x, z, 0.3), `${x} ${z}`).toBe(true);
          if (one.doing === "stand" && one.isAlone)
            expect(
              Math.min(...lanes.map((lane) => groundDistance(lane, one.body.at))),
            ).toBeGreaterThan(1.9);
        }
      });
    }
    expect([...did].sort()).toEqual([
      "getUp",
      "sit",
      "sit and talk",
      "sitDown",
      "stand",
      "stand and talk",
      "walk",
    ]);
  });

  it("nobody appears or disappears before the eyes of the visitor", async () => {
    const game = await play(level);
    // Down a whole street, from a square to the plaza.
    const from = laneEnd("a.stop");
    game.teleport({
      at: { ...from, y: level.ground!.height(from.x, from.z) },
      heading: headingTo(from, vec()),
    });
    hold(game, {}, 0.1);
    let known = new Map(outside(game).map((one) => [one.id, one.body.at]));
    const isNear = (at: Vec3) => {
      const turn = turnBetween(game.camera.heading, headingTo(feet(game), at));
      return Math.abs(turn) < 0.9 && groundDistance(at, feet(game)) < 55;
    };
    let changes = 0;
    hold(game, { y: 1, run: true }, 16, () => {
      const now = new Map(outside(game).map((one) => [one.id, one.body.at]));
      for (const [id, at] of now) {
        if (known.has(id)) continue;
        changes++;
        expect(isNear(at)).toBe(false);
      }
      for (const [id, at] of known) if (!now.has(id)) expect(isNear(at)).toBe(false);
      known = now;
    });
    expect(changes).toBeGreaterThan(3);
  });

  it("who asked for less movement sees nobody walk", async () => {
    const game = await play(level);
    game.crowd.calm = true;
    hold(game, {}, 60, () => {
      for (const { citizen } of game.crowd.people) {
        expect(["stand", "sit"]).toContain(citizen.doing);
      }
    });
  });
});

describe("before a car", () => {
  const open: Area = {
    paths: { isFree: () => true, clear: () => true },
    mayStand: () => true,
    way: (from, to) => wayAlong([from.at, to.at]),
    somewhere: () => null,
    seats: [],
    isLane: () => true,
  };

  it("they run to the side at every speed, before it is there", () => {
    for (const speed of [3, 8, 14, PACE.drive, PACE.boost]) {
      for (const beside of [-1.6, -0.7, 0, 0.4, 1.5]) {
        const one = createCitizen({
          id: 1,
          area: open,
          taken: new Map(),
          random: randomFrom(3),
          start: { level: 0, at: vec(beside, 0, 0), heading: 1 },
          look: { colours: 0, size: 1, pace: 1.2, style: "walk" },
        });
        const car = vec(0, 0, -90);
        for (let z = -90; z < 12; z += speed * STEP) {
          const at = { ...car, z };
          const around: Around = {
            visitor: null,
            guides: [],
            people: [one],
            danger: {
              at,
              way: Array.from({ length: 60 }, (_, i) => ({
                at: vec(0, 0, z - 3 + i * 1.5),
                heading: 0,
              })).filter((one) => one.at.z < z + 5 + speed * 1.6),
              speed,
              rounds: [-1, 0.3, 1.6].map((by) => ({ x: 0, z: z + by })),
            },
            calm: false,
          };
          one.begin();
          const before = one.body.at;
          one.step(around);
          // The car never had to push it.
          expect(groundDistance(before, one.body.at)).toBeLessThan(0.1);
          expect(Math.hypot(one.body.at.x, one.body.at.z - z)).toBeGreaterThan(ROUND + 0.25);
        }
      }
    }
  });

  it("nobody is ever under it, however somebody drives", async () => {
    const game = await play(level);
    const car = game.cars!.all.find(({ id }) => id === "p")!;
    const { at, heading } = car.body;
    const beside = place(vec(2.4, 0, 0), at, heading);
    game.teleport({ at: beside, heading: headingTo(beside, at) });
    hold(game, {}, 0.2);
    game.interact();
    hold(game, {}, 0.6);
    expect(game.cars!.mine).not.toBeNull();
    const random = randomFrom(11);
    let ran = 0;
    for (let i = 0; i < 60; i++) {
      // Toward somebody, as fast as it goes.
      const near = outside(game)
        .filter(({ doing }) => doing === "walk" || doing === "stand")
        .sort(
          (a, b) => groundDistance(a.body.at, car.body.at) - groundDistance(b.body.at, car.body.at),
        );
      const goal = near[Math.floor(random() * 3)];
      hold(game, {}, STEP);
      for (let step = 0; step < 90; step++) {
        const turn = goal
          ? turnBetween(car.body.heading, headingTo(car.body.at, goal.body.at))
          : 0.4;
        hold(
          game,
          {
            x: Math.max(-1, Math.min(1, -turn * 2)),
            y: random() < 0.02 ? -1 : 1,
            run: i % 3 === 0,
          },
          STEP,
        );
        for (const one of outside(game)) {
          if (one.doing === "run") ran++;
          if (one.seat || Math.abs(car.body.speed) < 1.5) continue;
          for (const round of car.body.rounds) {
            expect(Math.hypot(one.body.at.x - round.x, one.body.at.z - round.z)).toBeGreaterThan(
              ROUND,
            );
          }
        }
      }
    }
    expect(ran).toBeGreaterThan(30);
  });
});

describe("in the buildings", () => {
  it.each(level.buildings!.map(({ layout }) => layout.building.id))(
    "%s has people on every floor, and they leave the good places to the visitor",
    async (id) => {
      const { layout, ground } = doorOf(id);
      const { area } = roomsOf(layout);
      const { paths } = standingIn(layout);
      const things = layout.levels.map((_, floor) => obstacles(layout, floor));
      const game = await play(level);
      for (const [floor, y] of layout.levels.entries()) {
        const { at } = layout.places.find((one) => one.id === "lobby" && one.level === floor)!;
        const world = place({ ...at, y }, ground.at, ground.heading);
        game.teleport({ at: world, heading: 0 });
        hold(game, {}, 0.3);
        const here = () => inside(game).filter(({ body }) => body.level === floor);
        expect(here().length, `floor ${floor}`).toBeGreaterThan(0);
        hold(game, {}, 14);
        for (let i = 0; i < 40; i++) {
          hold(game, {}, 0.25);
          for (const one of here()) {
            expect(one.body.at.y).toBeCloseTo(y, 1);
            const { x, z } = one.body.at;
            const about = `${one.doing} at ${x} ${z} on floor ${floor}`;
            if (isAtSeat(one, area)) continue;
            // Between a table and a chair there is little room, but nobody walks through them.
            for (const { x0, x1, z0, z1 } of things[floor]!)
              expect(x > x0 && x < x1 && z > z0 && z < z1, about).toBe(false);
            if (isAtSeat(one, area, 2.4)) continue;
            expect(paths.isFree(floor, one.body.at), about).toBe(true);
            if (one.isAlone) expect(area.mayStand(floor, one.body.at)).toBe(true);
          }
        }
      }
    },
  );

  it("somebody who stands where the visitor goes makes room", async () => {
    const { ground } = doorOf("p1");
    const game = await play(level);
    game.teleport({ at: place(vec(0, 0, 4), ground.at, ground.heading), heading: 0 });
    hold(game, {}, 1);
    let tried = 0;
    for (let i = 0; i < 12; i++) {
      hold(game, {}, 3);
      const one = inside(game).find(
        ({ doing, body, seat }) => doing === "stand" && !seat && body.level === 0,
      );
      if (!one) continue;
      tried++;
      game.teleport({ at: place(one.body.at, ground.at, ground.heading), heading: 0 });
      hold(game, {}, 2.5);
      const { at } = one.body;
      expect(groundDistance(place(at, ground.at, ground.heading), feet(game))).toBeGreaterThan(
        0.75,
      );
    }
    expect(tried).toBeGreaterThan(2);
  });
});

/** The last point of the lane that leads to a node. */
function laneEnd(node: string): Vec3 {
  const [x, y] = level.traffic!.roads.lanes.find(({ to }) => to === node)!.points.at(-1)!;
  return vec(x, 0, -y);
}
