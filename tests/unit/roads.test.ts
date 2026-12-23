import { buildings } from "@/city/data/buildings/index";
import { city } from "@/city/data/city";
import { districts } from "@/city/data/districts";
import { roadsOf } from "@/city/kit/roads";
import { createBlocks } from "@/sim/car/blocks";
import { BASE, CAR, carries, fits, MOST } from "@/sim/car/body";
import { createRoadMap, findWay, NEEDS, poseAt, type Fits, type Pose } from "@/sim/car/way";
import { cityLevel } from "@/sim/levels/city";
import { direction, planHeading, turnBetween } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { randomFrom } from "../support/play";

const { traffic, ground } = cityLevel();
const { roads, solids } = traffic!;
const blocks = createBlocks(solids, ground);
const land = ground!;
const map = createRoadMap(roads, (at) =>
  !carries(land, at) || !blocks.isFree(at.x, at.z, NEEDS.least)
    ? 0
    : blocks.isFree(at.x, at.z, NEEDS.well)
      ? 2
      : 1,
);
const here: Fits = (pose, room) => fits(blocks, land, pose, room);
/** Free of everything that stands there. The ground is another question. */
const free: Fits = (pose, room) => fits(blocks, null, pose, room);
const alone: Fits = () => true;
const parked = roads.parking.map(({ at, toward }): Pose => ({
  at: { x: at[0], z: -at[1] },
  heading: planHeading(toward),
}));

/** The tightest bend that the wheels allow, with a little for points that lie near each other. */
const TIGHTEST = (Math.tan(MOST) / BASE) * 1.3;

describe("the roads", () => {
  it("join at every node, and every one leads on", () => {
    const ends = new Map<string, readonly [number, number]>();
    for (const { from, to, points } of roads.lanes) {
      for (const [node, point] of [
        [from, points[0]!],
        [to, points.at(-1)!],
      ] as const) {
        const known = ends.get(node) ?? point;
        ends.set(node, known);
        expect(Math.hypot(known[0] - point[0], known[1] - point[1]), node).toBeLessThan(0.01);
      }
    }
    const [starts, goals] = [
      new Set(roads.lanes.map(({ from }) => from)),
      new Set(roads.lanes.map(({ to }) => to)),
    ];
    expect([...ends.keys()].filter((node) => !starts.has(node) || !goals.has(node))).toEqual([]);
  });

  it("are free for a car everywhere, and never tighter than its wheels can turn", () => {
    for (const { from, to, places, headings, along } of map.roads) {
      const name = `${from} to ${to}`;
      for (const [i, rear] of places.entries()) {
        const { x, z } = direction(headings[i]!);
        const at = { x: rear.x - x * CAR.axles.rear, z: rear.z - z * CAR.axles.rear };
        expect(here({ at, heading: headings[i]! }, 0.05), `${name} at ${at.x} ${at.z}`).toBe(true);
        if (i < 2) continue;
        const bend = Math.abs(turnBetween(headings[i - 1]!, headings[i]!));
        expect(bend / (along[i]! - along[i - 1]!), name).toBeLessThan(TIGHTEST);
      }
    }
  });

  it("have a stop in every district, at the lake and at the sea, and a car everywhere but at the lake", () => {
    const all = districts.map(({ id }) => id).sort();
    expect(roads.stops.map(({ id }) => id).sort()).toEqual([...all, "lake", "sea"].sort());
    expect(roads.parking.map(({ id }) => id).sort()).toEqual([...all, "sea"].sort());
    for (const pose of parked) expect(here(pose, 0.2)).toBe(true);
  });

  it("are hard ground, and the fields are not", () => {
    for (const { points } of roads.lanes)
      for (const point of points) expect(roads.isPaved(point)).toBe(true);
    expect(roads.isPaved([60, 60])).toBe(false);
  });

  it("follow a city with other measures", () => {
    const wider = roadsOf({
      city: { ...city, ring: { ...city.ring, radius: city.ring.radius + 6 } },
      districts,
      buildings,
    });
    expect(wider.lanes).toHaveLength(roads.lanes.length);
  });
});

describe("the way of a car that drives by itself", () => {
  const random = randomFrom(11);
  const anywhere = (count: number) => {
    const found: Pose[] = [];
    while (found.length < count) {
      const [angle, r] = [random() * Math.PI * 2, Math.sqrt(random()) * 262];
      const pose = {
        at: { x: Math.cos(angle) * r, z: Math.sin(angle) * r },
        heading: random() * Math.PI * 2,
      };
      // Between the rocks at the waterfall a car could be put, but it could never drive there.
      const onRocks = Math.hypot(pose.at.x, pose.at.z + 250) < 60;
      if (here(pose, 0.05) && !onRocks) found.push(pose);
    }
    return found;
  };

  it("leads back from everywhere beside the road to the sea and on the beach", () => {
    let found = 0;
    for (let tries = 0; found < 16 && tries < 400; tries++) {
      const pose = {
        at: { x: (random() - 0.5) * 170, z: 280 + random() * 165 },
        heading: random() * Math.PI * 2,
      };
      if (!here(pose, 0.05)) continue;
      found++;
      const from = JSON.stringify(pose);
      for (const id of ["p", "sea"] as const) {
        const track = findWay(map, pose, id, here, alone)!;
        expect(track, `${from} to ${id}`).not.toBeNull();
        for (let far = 0; far < track.length; far += 0.5)
          expect(free(poseAt(track, far), -0.06), `${from} to ${id} after ${far} m`).toBe(true);
      }
    }
    expect(found).toBe(16);
  });

  it("leads from every parking place to every stop", () => {
    for (const start of parked)
      for (const { id } of roads.stops) expect(findWay(map, start, id, here, alone)).not.toBeNull();
  });

  it("is found from anywhere, touches nothing and has no bend that a car cannot drive", () => {
    for (const start of anywhere(70)) {
      const { id } = roads.stops[Math.floor(random() * roads.stops.length)]!;
      const from = JSON.stringify(start);
      const track = findWay(map, start, id, here, alone)!;
      expect(track, `${from} to ${id}`).not.toBeNull();
      expect(track.speeds.at(-1)).toBe(0);
      for (let far = 0; far < track.length; far += 0.5)
        expect(free(poseAt(track, far), -0.06), `${from} to ${id} after ${far} m`).toBe(true);
      for (let i = 1; i < track.steps.length; i++) {
        const long = track.along[i]! - track.along[i - 1]!;
        const turn = turnBetween(track.steps[i - 1]!.heading, track.steps[i]!.heading);
        if (long > 0.05) expect(Math.abs(turn) / long, `${from} to ${id}`).toBeLessThan(TIGHTEST);
      }
      const end = poseAt(track, track.length);
      const places = map.endsOf(id);
      const away = Math.min(...places.map(({ x, z }) => Math.hypot(end.at.x - x, end.at.z - z)));
      expect(away).toBeLessThan(5);
    }
  });

  it("goes around a car that somebody left on the road", () => {
    // In the middle of the way from the plaza to a district.
    const left = { x: 85, z: 2.2 };
    const apart: Fits = ({ at, heading }, room) => {
      const { x, z } = direction(heading);
      return [-1.03, 0.29, 1.6].every(
        (by) => Math.hypot(at.x + x * by - left.x, at.z + z * by - left.z) > 2.6 + room,
      );
    };
    const track = findWay(map, parked[0]!, "b", here, apart)!;
    for (let far = 0; far < track.length; far += 0.5) {
      expect(apart(poseAt(track, far), -0.1)).toBe(true);
      expect(free(poseAt(track, far), -0.06)).toBe(true);
    }
    const end = poseAt(track, track.length).at;
    const [stop] = map.endsOf("b");
    expect(Math.hypot(end.x - stop!.x, end.z - stop!.z)).toBeLessThan(5);
  });
});
