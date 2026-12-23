import { buildings } from "@/city/data/buildings/index";
import { vec } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { visit, type Visit } from "./visit";

/** Buildings that stand somewhere else and turned, as in the city: every third one. */
const placed = (index: number) => ({
  ground:
    index % 3 === 0
      ? { at: vec(120, 0, -75), heading: Math.PI / 2 }
      : index % 3 === 1
        ? { at: vec(-60, 0, 210), heading: Math.PI }
        : { at: vec(), heading: 0 },
});

/** The robot does everything that belongs to a whole tour. */
function expectAll(v: Visit) {
  const missing = v.required.filter((line) => !v.heard.has(line));
  expect(missing, "lines that were not said").toEqual([]);
}
/** Out of the building, and the robot goes back to its desk. */
function finish(v: Visit) {
  v.leave();
  expect(v.heard.has(`${v.building.id}.goodbye`), "says goodbye").toBe(true);
  v.until("the robot is at its desk", v.isHome);
}

/** One part of the city, so the parts can run beside each other. */
export function visitsOf(part: number, parts: number) {
  const mine = buildings.map((building, i) => [building.id, i] as const);
  describe.each(mine.filter(([, i]) => i % parts === part))("%s", (id, index) => {
    const start = () => visit(id, placed(index));

    it("leads a visitor through every room by elevator", async () => {
      const v = await start();
      v.enter();
      v.guide.choose("lead");
      v.until(
        "the tour is over",
        () => v.guide.mode === "none",
        () => v.followRobot(),
        600,
      );
      expectAll(v);
      expect(v.heard.has(`${id}.stairs`), "nobody took the stairs").toBe(false);
      finish(v);
    });

    it("leads a visitor who always takes the stairs", async () => {
      const v = await start();
      v.enter();
      v.guide.choose("lead");
      v.until(
        "the tour is over",
        () => v.guide.mode === "none",
        () => v.followRobot({ stairs: true }),
        600,
      );
      expectAll(v);
      expect(v.heard.has(`${id}.stairs`)).toBe(true);
      finish(v);
    });

    it("follows a visitor who walks around", async () => {
      const v = await start();
      v.enter();
      v.guide.choose("follow");
      const rooms = v.guide.stops;
      rooms.forEach((stop, i) => {
        if (stop.level !== v.floor()) {
          // Up by elevator and by stairs, in turn.
          if (i % 2) v.ride(stop.level % v.building.elevators, stop.level);
          else v.goTo(v.node("lobby", stop.level));
        }
        const bay = v.layout.bays.find(({ room }) => room === stop.id);
        v.goTo(bay ? { level: stop.level, at: bay.stand.at } : v.node(`${stop.id}.stand`));
        v.until(`the robot explains ${stop.id}`, () => v.heard.has(`${stop.id}.room`), v.rest, 45);
        v.until("it is said", () => !v.guide.speech.busy);
        expect(v.guide.level).toBe(stop.level);
      });
      v.goTo(v.node("lobby", 0), { run: true });
      expectAll(v);
      finish(v);
    });

    it("leaves a visitor alone who wants that", async () => {
      const v = await start();
      v.enter();
      v.guide.choose("stop");
      v.guide.stops.forEach((stop, i) => {
        if (stop.level !== v.floor() && i % 2) v.ride(0, stop.level);
        v.goTo(stop);
      });
      expect(v.isHome()).toBe(true);
      expect([...v.heard.keys()]).toEqual([`${id}.greeting`]);
      v.leave();
      expect(v.heard.has(`${id}.goodbye`)).toBe(true);
    });
  });
}
