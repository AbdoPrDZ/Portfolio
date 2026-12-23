import { TRACK } from "@/sim/exhibits/car";
import { inside, place, vec, type Vec3 } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet, hold, walkTo } from "../support/play";
import { visit, type Visit } from "../support/visit";

const TRACK_ID = "f1.0.track.drive";

async function inWorkshop() {
  const v = await visit("f1", { ground: { at: vec(60, 0, -40), heading: Math.PI / 2 } });
  const exhibit = v.game.exhibits.find(TRACK_ID)!;
  const car = exhibit.machine.car!;
  /** Places on the track: x to the right for somebody at the console, z towards them. */
  const spot = (x: number, z: number) => place(vec(x, 0, z), exhibit.at, exhibit.heading);
  const here = () => inside(feet(v.game), exhibit.at, exhibit.heading);
  const go = (x: number, z: number) => walkTo(v.game, spot(x, z), { seconds: 12, near: 0.4 });
  const wait = (seconds: number) => {
    let left = seconds * 60;
    v.until("a moment", () => left-- <= 0, v.rest, seconds + 1);
  };
  /** Straight to somewhere in the yard, as somebody who comes along the street. */
  const appear = (x: number, z: number) =>
    v.game.teleport({ at: spot(x, z), heading: exhibit.heading + Math.PI });
  return { v, car, exhibit, spot, here, go, wait, appear };
}
const isHeard = (v: Visit, line: string) => () => v.heard.has(line);
/** What the visitor can do where they stand and look. */
const offer = (v: Visit, looks: number) => {
  v.game.camera.reset(looks);
  // They turn while they take a step.
  hold(v.game, { y: 1 }, 0.1);
  hold(v.game, {}, 0.2);
  return v.game.offer;
};

describe("the test track beside the workshop", () => {
  it("wakes up when the first visitor comes near, and their robot greets them there", async () => {
    const { v, car, appear, wait } = await inWorkshop();
    expect(car.doing).toBe("off");
    appear(3, 12);
    v.until("the car drives", () => car.doing === "drive", v.rest, 5);
    v.until("a greeting", isHeard(v, "f1.greeting"), v.rest, 20);
    v.guide.choose("follow");
    v.until("the track is explained", isHeard(v, "f1.0.track.room"), v.rest, 40);
    wait(12);
    // The robot never leaves its building.
    const { width, depth } = v.building.size;
    expect(Math.abs(v.guide.body.at.x)).toBeLessThan(width / 2);
    expect(Math.abs(v.guide.body.at.z)).toBeLessThan(depth / 2);
    expect(v.heard.has("f1.goodbye"), "nobody left").toBe(false);
  });

  it("stands still for as long as somebody wants, also when they come back", async () => {
    const { car, appear, wait } = await inWorkshop();
    appear(3, 12);
    wait(3);
    car.stop();
    appear(3, 60);
    wait(1);
    appear(3, 12);
    wait(3);
    expect(car.doing).toBe("off");
  });

  it("lets people walk in over its edge, and out again on every side", async () => {
    const { v, go, here, appear } = await inWorkshop();
    v.game.exhibits.find(TRACK_ID)!.machine.car!.clear();
    appear(4, 11.5);
    expect(go(4, 0)).toBe(true);
    for (const [x, z] of [
      [12, 0],
      [0, 0],
      [-12, 0],
      [0, 0],
      [0, -10.5],
      [0, 0],
      [4, 11],
    ] as const) {
      expect(go(x, z), `${x} ${z}, at ${JSON.stringify(here())}`).toBe(true);
    }
  });

  it("offers walls where somebody looks, and takes them away again", async () => {
    const { v, car, exhibit, appear } = await inWorkshop();
    car.clear();
    appear(TRACK.cell / 2, 5);
    hold(v.game, {}, 0.3);
    const away = exhibit.heading + Math.PI;
    const first = offer(v, away)!;
    expect(first.label).toBe("Put a wall here");
    first.act();
    hold(v.game, {}, 0.1);
    expect(car.walls.filter(Boolean)).toHaveLength(1);
    const second = offer(v, away)!;
    expect(second.label).toBe("Take this wall away");
    second.act();
    hold(v.game, {}, 0.1);
    expect(car.walls.filter(Boolean)).toHaveLength(0);
  });

  it("never holds anybody: they jump over walls on all four sides", async () => {
    const { v, car, here, spot, appear } = await inWorkshop();
    car.clear();
    const [x, z] = [TRACK.cell / 2, TRACK.cell];
    appear(x, z);
    hold(v.game, {}, 0.3);
    for (const heading of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const i = car.placeBefore({ x, z }, heading)!;
      expect(car.put(i), `${heading}`).toBe(true);
    }
    hold(v.game, {}, 0.2);
    // Without a jump they stay between the walls.
    const target = (to: Vec3) =>
      v.game.camera.reset(Math.atan2(to.x - feet(v.game).x, to.z - feet(v.game).z));
    target(spot(x, z + 8));
    hold(v.game, { y: 1 }, 1.5);
    expect(here().z).toBeLessThan(z + TRACK.cell / 2);
    hold(v.game, { y: 1, jump: true }, 1);
    expect(here().z).toBeGreaterThan(z + TRACK.cell / 2);
  });

  it("the car sees a visitor, and pushes nobody", async () => {
    const { v, car, exhibit, here, wait, appear } = await inWorkshop();
    car.choose("open");
    const { x, z } = car.at;
    appear(x, z - 5);
    wait(0.3);
    const before = here();
    car.start();
    v.until("it stops before them", () => car.doing === "look-right", v.rest, 10);
    expect(here().x).toBeCloseTo(before.x, 1);
    expect(here().z).toBeCloseTo(before.z, 1);
    expect(car.at.z).toBeGreaterThan(before.z + 1);
    expect(exhibit.machine.version).toBeGreaterThan(0);
  });
});
