import { buildings } from "@/city/data/buildings/index";
import { layoutOf } from "@/city/kit/layout";
import { stopsOf } from "@/city/kit/stops";
import { standingIn } from "@/sim/nav/standing";
import { pointOn, wayTo, type Way } from "@/sim/nav/way";
import { groundDistance, vec, type Vec3 } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { randomFrom } from "../support/play";

describe.each(buildings.map((building) => [building.id, building] as const))(
  "%s",
  (_, building) => {
    const layout = layoutOf(building);
    const { paths, mayStand, beside, lobbies } = standingIn(layout);
    const stops = stopsOf(layout);
    const desk = { level: 0, at: layout.desk.at };
    const places = [
      { id: "desk", ...desk },
      { id: "greeting", level: 0, at: layout.greeting.at },
      ...lobbies.map((at, level) => ({ id: `lobby ${level}`, level, at })),
      ...stops,
    ];

    /** Every part of a way that is not a flight goes through free space. */
    function expectFree(way: Way, level: number) {
      let floor = level;
      for (let i = 1; i < way.points.length; i++) {
        const middle = (way.along[i - 1]! + way.along[i]!) / 2;
        const flight = way.flights.find(({ from, to }) => middle > from && middle < to);
        if (flight) floor = flight.up ? flight.level + 1 : flight.level;
        else expect(paths.clear(floor, way.points[i - 1]!, way.points[i]!)).toBe(true);
      }
      return floor;
    }

    it("has a stop for every room, and for the place in the open", () => {
      expect(stops.map(({ id }) => id)).toEqual(layout.rooms.map(({ id }) => id));
    });

    it("lets the robot stand at its desk, at the entrance and at every stop, out of the way", () => {
      for (const { id, level, at } of places) expect(mayStand(level, at), id).toBe(true);
    });

    it("leads from every stop to every other one by the stairs", () => {
      for (const from of places) {
        for (const to of places) {
          const way = wayTo(paths, from, to);
          expect(way, `${from.id} to ${to.id}`).not.toBeNull();
          expect(expectFree(way!, from.level)).toBe(to.level);
          expect(way!.flights).toHaveLength(Math.abs(from.level - to.level));
          expect(groundDistance(pointOn(way!, way!.length), to.at)).toBeLessThan(0.01);
        }
      }
    });

    it("finds a place beside a visitor, wherever they are", () => {
      const random = randomFrom(7);
      const { width, depth } = building.size;
      let near = 0;
      let all = 0;
      for (let i = 0; i < 400; i++) {
        const level = Math.floor(random() * layout.levels.length);
        const at: Vec3 = vec(
          (random() - 0.5) * (width - 1.4),
          layout.levels[level],
          (random() - 0.5) * (depth - 1.4),
        );
        if (!paths.isFree(level, at)) continue;
        const spot = beside(level, { at, heading: random() * 6.28 }, layout.desk.at);
        expect(spot).not.toBeNull();
        expect(mayStand(level, spot!)).toBe(true);
        expect(groundDistance(at, spot!)).toBeGreaterThan(1);
        all++;
        if (groundDistance(at, spot!) < 3) near++;
      }
      expect(all).toBeGreaterThan(50);
      expect(near / all, `${near} of ${all}`).toBeGreaterThan(0.8);
    });
  },
);
