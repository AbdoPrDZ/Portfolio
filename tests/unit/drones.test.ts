import { roomInside } from "@/city/kit/coast";
import { roadsOf } from "@/city/kit/roads";
import { buildings } from "@/city/data/buildings";
import { city } from "@/city/data/city";
import { districts } from "@/city/data/districts";
import { createAir } from "@/sim/drone/air";
import { BOUNDS, DRONE, FLIES } from "@/sim/drone/flight";
import { GEARS, paceOf } from "@/sim/drone/drones";
import { createWay } from "@/sim/drone/way";
import { NO_INPUT, type Game, type Input } from "@/sim/game";
import { cityLevel } from "@/sim/levels/city";
import { STEP } from "@/sim/loop";
import { direction, groundDistance, headingTo, toPlan, turnBetween, vec } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet, hold, play, randomFrom } from "../support/play";

const level = cityLevel();
const traffic = level.air!;
const land = level.ground!;
const air = createAir(traffic.solids, traffic.rounds, land);

describe("the air over the city", () => {
  it("pushes a ball out of boxes and round things the short way", () => {
    const box = { kind: "wall" as const, at: vec(0, 5, 0), size: vec(10, 10, 4), heading: 0 };
    const some = createAir([box], [{ at: vec(20, 2, 0), radius: 2, height: 6 }], null);
    expect(some.free(vec(0, 5, 3), 0.5)).toBeNull();
    expect(some.free(vec(0, 5, 1.8), 0.5)!.at).toMatchObject({ x: 0, y: 5, z: 2.5 });
    expect(some.free(vec(1, 9.8, 0.2), 0.5)!.at.y).toBeCloseTo(10.5);
    const corner = some.free(vec(5.2, 5, 2.2), 0.5)!.at;
    expect(Math.hypot(corner.x - 5, corner.z - 2)).toBeCloseTo(0.5);
    expect(some.free(vec(21.9, 4, 0), 0.5)!.at.x).toBeCloseTo(22.5);
    expect(some.free(vec(20, 8.4, 0.3), 0.5)!.at.y).toBeCloseTo(8.5);
    const turned = createAir([{ ...box, heading: Math.PI / 2 }], [], null);
    expect(turned.free(vec(3, 5, 0), 0.5)).toBeNull();
    expect(turned.free(vec(1.8, 5, 0), 0.5)!.at.x).toBeCloseTo(2.5);
  });
});

describe("the drones that work in the city", () => {
  it.each(traffic.ways)("$id flies around, and nothing is in its way", (one) => {
    const { points } = one;
    // Where it can have its turbo it is that fast, in every bend.
    const speed = one.turbo ?? one.speed;
    const way = createWay(points);
    expect(way.length).toBeGreaterThan(80);
    let last = way.pose(0, speed);
    const seconds = way.length / speed;
    for (let time = 0; time < seconds; time += 0.1) {
      const now = way.pose(time * speed, speed);
      const { x, y, z } = now.at;
      const about = `at ${x.toFixed()} ${y.toFixed()} ${z.toFixed()}`;
      expect(air.isFree(now.at, 1.5), about).toBe(true);
      expect(y - air.floor(x, z), about).toBeGreaterThan(8);
      expect(Math.hypot(x, z), about).toBeLessThan(city.radius);
      // It turns softly.
      expect(Math.abs(turnBetween(last.heading, now.heading)), about).toBeLessThan(0.16);
      last = now;
    }
  });

  it("have a turbo now and then, that comes and goes softly", () => {
    const fast = traffic.ways.filter(({ turbo }) => turbo);
    expect(fast.length).toBeGreaterThan(1);
    for (const { speed, turbo = 0 } of fast) {
      let last = paceOf({ speed, turbo }, 0);
      let [slowest, fastest] = [Infinity, 0];
      for (let time = 0.1; time < 60; time += 0.1) {
        const now = paceOf({ speed, turbo }, time);
        // What it flew fits how fast it was, also where one round ends and the next one begins.
        expect((now.metres - last.metres) / 0.1).toBeCloseTo((now.speed + last.speed) / 2, 1);
        expect(Math.abs(now.speed - last.speed) / 0.1, `${time}`).toBeLessThan(14);
        [slowest, fastest] = [Math.min(slowest, now.speed), Math.max(fastest, now.speed)];
        last = now;
      }
      expect(slowest).toBeCloseTo(speed);
      expect(fastest).toBeCloseTo(turbo, 0);
    }
    // Without one it is always as fast.
    expect(paceOf({ speed: 5 }, 12)).toEqual({ metres: 60, speed: 5, rush: 0 });
  });
});

describe("the drones that wait", () => {
  const { lanes, isPaved } = roadsOf({ city, districts, buildings });
  it.each(traffic.pads)("$id is free, on dry ground, and in nobody's way", ({ id, at, stand }) => {
    // Nothing over it, so it can always come home.
    for (let y = at.y + 0.6; y < BOUNDS.high; y += 0.5)
      expect(air.isFree({ ...at, y }, DRONE.radius + 0.2), `${id} at ${y}`).toBe(true);
    expect(land.water(at.x, at.z)).toBe(0);
    for (const spot of [at, stand]) {
      const nearest = Math.min(
        ...lanes.flatMap(({ points }) =>
          points.map(([x, y]) => Math.hypot(x - toPlan(spot)[0], y - toPlan(spot)[1])),
        ),
      );
      expect(nearest, "metres to a lane").toBeGreaterThan(2.6);
    }
    const own = [at, stand];
    const others = level.traffic!.solids.filter(
      (one) => !own.some((spot) => groundDistance(spot, one.at) < 0.01),
    );
    const without = createAir(others, [], land);
    expect(without.isFree(vec(at.x, at.y + 0.5, at.z), 1.2), "room around it").toBe(true);
    expect(without.isFree(vec(stand.x, stand.y + 0.6, stand.z), 0.7), "room at its stand").toBe(
      true,
    );
    if (id !== "lake") expect(isPaved(toPlan(at))).toBe(true);
  });
});

/** Somebody before the stand of a drone, who presses the key. */
async function pilot(id = "p") {
  const game = await play(level);
  const drones = game.drones!;
  const drone = drones.own.find((one) => one.id === id)!;
  const { stand } = drone;
  const away = headingTo(drone.home.at, stand);
  const by = direction(away);
  const at = vec(stand.x + by.x * 0.9, stand.y, stand.z + by.z * 0.9);
  game.teleport({ at, heading: headingTo(at, stand) });
  hold(game, {}, 0.3);
  expect(game.offer?.id).toBe(`drone.${id}`);
  game.interact();
  return { game, drones, drone };
}
const look = (game: Game, seconds: number, turn: number, intent: Partial<Input["intent"]> = {}) => {
  for (let time = 0; time < seconds; time += STEP)
    game.frame(STEP, {
      intent: { ...NO_INPUT.intent, ...intent },
      look: { ...NO_INPUT.look, turn: turn * STEP, byHand: true },
    });
};

describe("flying", () => {
  it("begins with goggles and a remote, and goes where the visitor wants", async () => {
    const { game, drones, drone } = await pilot();
    const [stood, from] = [feet(game), { ...drone.flight.at }];
    expect(drones.flies).toBe(false);
    hold(game, { y: 1 }, GEARS.all - 0.3);
    expect(game.player.motion).toBe("fly");
    expect(drones.dressing).toBeGreaterThan(GEARS.puts);
    expect(feet(game)).toEqual(stood);
    hold(game, {}, 0.5);
    expect(drones.flies).toBe(true);
    expect(drone.flight.at.y).toBeGreaterThan(from.y + 1.5);
    // The picture is that of the drone.
    expect(groundDistance(game.camera.at, drone.flight.at)).toBeLessThan(0.6);

    const heading = game.camera.heading;
    const at = { ...drone.flight.at };
    hold(game, { y: 1, up: true }, 2);
    expect(turnBetween(headingTo(at, drone.flight.at), heading)).toBeCloseTo(0, 1);
    expect(drone.flight.speed).toBeGreaterThan(FLIES.ahead[0] * 0.9);
    expect(drone.flight.at.y).toBeGreaterThan(at.y + 7);
    hold(game, { down: true }, 0.8);
    expect(drone.flight.climbs).toBeLessThan(-3);
    hold(game, {}, 3);
    expect(drone.flight.speed).toBeLessThan(0.1);
    // Nobody walks away in the meantime.
    expect(feet(game)).toEqual(stood);
    // The mouse turns it.
    look(game, 1, 1.2);
    expect(turnBetween(heading, drone.flight.view().heading)).toBeCloseTo(1.2, 0);
  });

  it("is fast with one click and has a turbo with two, up to the edge of the city", async () => {
    const { game, drone } = await pilot();
    hold(game, { up: true }, GEARS.all + 4);
    const click = (seconds: number) => {
      hold(game, { y: 1, up: true, faster: true }, STEP);
      hold(game, { y: 1, up: true }, seconds);
    };
    click(1.6);
    expect(drone.flight.speed).toBeGreaterThan(FLIES.ahead[1] * 0.9);
    expect(drone.flight.speed).toBeLessThanOrEqual(FLIES.ahead[1]);
    expect(drone.flight.rush).toBe(0);
    click(2);
    expect(drone.flight.speed).toBeGreaterThan(FLIES.ahead[2] * 0.9);
    expect(drone.flight.rush).toBeGreaterThan(0.7);
    click(2.4);
    expect(drone.flight.speed).toBeLessThan(FLIES.ahead[0] * 1.2);
  });

  it("turns with two keys as well, and not when the mouse does it", async () => {
    const { game, drone } = await pilot();
    game.camera.follow(true);
    hold(game, {}, GEARS.all + 0.4);
    const was = drone.flight.view().heading;
    hold(game, { x: 1, y: 1 }, 1);
    expect(turnBetween(was, drone.flight.view().heading)).toBeLessThan(-0.6);
    const now = drone.flight.view().heading;
    look(game, 1, 0, { move: { x: 1, y: 1 } });
    expect(Math.abs(turnBetween(now, drone.flight.view().heading))).toBeLessThan(0.12);
  });

  it("ends at once, wherever it is, and the drone comes home by itself", async () => {
    const { game, drones, drone } = await pilot();
    const stood = feet(game);
    hold(game, {}, GEARS.all + 0.3);
    hold(game, { x: 0.2, y: 1, up: true, run: true }, 6);
    expect(groundDistance(drone.flight.at, drone.home.at)).toBeGreaterThan(40);
    expect(game.offer?.id).toBe("drone.land");
    game.interact();
    hold(game, {}, GEARS.off + 0.1);
    expect(drones.holds).toBe(false);
    expect(game.player.motion).toBe("idle");
    expect(groundDistance(feet(game), stood)).toBeLessThan(0.01);
    expect(groundDistance(game.camera.at, stood)).toBeLessThan(7);
    // They walk away while it is on its way, and it goes around nothing: it flies over everything.
    hold(game, { y: -1 }, 0.5);
    expect(groundDistance(feet(game), stood)).toBeGreaterThan(1.5);
    let seconds = 0;
    while (drone.goes && seconds < 60) {
      hold(game, {}, 0.1);
      expect(air.isFree(drone.flight.at, DRONE.radius - 0.05)).toBe(true);
      seconds += 0.1;
    }
    expect(seconds).toBeLessThan(40);
    expect(drone.flight.at).toEqual(drone.home.at);
    expect(drone.flight.view().power).toBe(0);
  });

  it("can be stopped before it began, and taken over while it flies home", async () => {
    const { game, drones, drone } = await pilot();
    hold(game, {}, 0.6);
    game.interact();
    hold(game, {}, 0.3);
    expect(drones.holds).toBe(false);
    hold(game, { y: 1 }, 0.2);
    expect(game.player.motion).toBe("walk");
    expect(game.camera.near).toBeLessThan(1);
    hold(game, {}, 3);
    expect(drone.goes).toBeNull();

    const again = await pilot();
    hold(again.game, {}, GEARS.all + 0.3);
    hold(again.game, { y: 1, up: true, run: true }, 3);
    again.game.interact();
    hold(again.game, {}, 1.5);
    expect(again.game.offer?.id).toBe("drone.p");
    again.game.interact();
    const { flight } = again.drone;
    const at = { ...flight.at };
    hold(again.game, {}, GEARS.all + 0.3);
    expect(again.drones.flies).toBe(true);
    expect(groundDistance(flight.at, at)).toBeLessThan(2);
  });

  it("ends when the visitor is taken somewhere else", async () => {
    const { game, drones, drone } = await pilot();
    hold(game, {}, GEARS.all + 1);
    game.teleport(level.start);
    hold(game, {}, 0.1);
    expect(drones.holds).toBe(false);
    expect(drone.flight.at).toEqual(drone.home.at);
    expect(groundDistance(feet(game), level.start.at)).toBeLessThan(0.1);
    expect(groundDistance(game.camera.at, level.start.at)).toBeLessThan(7);
  });

  it("loads no rooms of a building over which it flies", async () => {
    const { game } = await pilot("b");
    hold(game, {}, GEARS.all + 0.3);
    hold(game, { up: true, run: true }, 6);
    hold(game, {}, 5);
    expect(game.streaming.shown.filter((id) => /^b1\./.test(id))).toEqual([]);
  });

  it.each([1, 2, 3, 4, 5, 6])("never gets into anything on random flight %i", async (seed) => {
    const random = randomFrom(seed);
    const pads = traffic.pads;
    const { game, drones, drone } = await pilot(pads[seed % pads.length]!.id);
    hold(game, {}, GEARS.all + 0.3);
    let fastest = 0;
    for (let i = 0; i < 40; i++) {
      const intent = {
        move: { x: random() * 2 - 1, y: random() * 1.4 - 0.4 },
        run: random() < 0.3,
        brake: random() < 0.3,
        sink: random() < 0.35,
      };
      const turn = (random() - 0.5) * 3;
      // Most of them fly with the turbo.
      for (let clicks = Math.floor(random() * 3); clicks > 0; clicks--)
        look(game, STEP, 0, { ...intent, run: false, faster: true });
      for (let part = 0; part < 6; part++) {
        look(game, 0.25, turn, intent);
        const { at } = drone.flight;
        fastest = Math.max(fastest, drone.flight.speed);
        const about = `at ${at.x.toFixed(1)} ${at.y.toFixed(1)} ${at.z.toFixed(1)}`;
        expect(air.isFree(at, DRONE.radius - 0.12), about).toBe(true);
        expect(at.y, about).toBeGreaterThan(air.floor(at.x, at.z) + 0.4);
        expect(at.y, about).toBeLessThanOrEqual(BOUNDS.high);
        expect(roomInside([at.x, -at.z]), about).toBeGreaterThanOrEqual(BOUNDS.edge - 0.1);
      }
    }
    expect(fastest).toBeGreaterThan(FLIES.ahead[1] + 4);
    expect(drones.flies).toBe(true);
    game.interact();
    hold(game, {}, 0.4);
    expect(drones.holds).toBe(false);
  });
});
