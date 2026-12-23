import { buildings } from "@/city/data/buildings/index";
import { findBuilding } from "@/city/places";
import { buildingLevel } from "@/sim/levels/buildings";
import { STEP } from "@/sim/loop";
import { place, vec, type Vec3 } from "@/sim/space";
import {
  AT_DOOR,
  createStreaming,
  NEAR,
  type LoadableBuilding,
  type Visit,
} from "@/sim/streaming/streaming";
import { describe, expect, it } from "vitest";
import { hold, play } from "../support/play";
import { ride } from "../support/rides";

const isFloor = (id: string) => /^[a-z]\d\.\d+$/.test(id);
/** The number of the floor in the name of an exhibit. */
const floorOf = (id: string) => Number(id.split(".")[1]);
const exhibits = (ids: readonly string[]) => ids.filter((id) => !isFloor(id));
const floors = (ids: readonly string[]) => [...new Set(exhibits(ids).map(floorOf))].sort();

const outside = (at: Vec3): Visit => ({ at, building: null, cabin: null });

type Streaming = ReturnType<typeof createStreaming>;
const wait = (streaming: Streaming, visit: Visit, seconds: number) => {
  for (let time = 0; time < seconds; time += STEP) streaming.frame(STEP, visit);
};

describe("the exhibits that are loaded", () => {
  it("are one more for each picture, the nearest first", () => {
    const streaming = createStreaming({
      exhibits: [
        { id: "far", at: vec(0, 0, 20) },
        { id: "near", at: vec(0, 0, 5) },
        { id: "too far", at: vec(0, 0, 90) },
        { id: "above", at: vec(0, 4.5, 5) },
      ],
    });
    expect(streaming.shown).toEqual([]);
    streaming.frame(STEP, outside(vec()));
    expect(streaming.shown).toEqual(["near"]);
    streaming.frame(STEP, outside(vec()));
    expect(streaming.shown).toEqual(["near", "far"]);
    const same = streaming.shown;
    streaming.frame(STEP, outside(vec()));
    expect(streaming.shown).toBe(same);
  });

  it("stay for some seconds after the visitor left, and are free again after that", () => {
    const streaming = createStreaming({ exhibits: [{ id: "a", at: vec() }] });
    streaming.frame(STEP, outside(vec()));
    wait(streaming, outside(vec(0, 0, 60)), 3.5);
    expect(streaming.shown).toEqual(["a"]);
    wait(streaming, outside(vec(0, 0, 60)), 1);
    expect(streaming.shown).toEqual([]);
  });

  it("are those of the floor where the elevator stops, and none of a floor on the way", async () => {
    const building = findBuilding("b1");
    const game = await play(buildingLevel(building));
    const elevator = game.elevators[0]!;
    const { spot } = elevator;
    game.teleport({
      at: place(vec(0, 0, spot.depth / 2 + 1.3), spot.at, spot.heading),
      heading: spot.heading + Math.PI,
    });
    hold(game, {}, 5);
    expect(floors(game.streaming.shown)).toEqual([0]);

    const seen = new Set<number>();
    let atDoor: readonly string[] | null = null;
    ride(game, elevator, 0, 5, () => {
      for (const id of exhibits(game.streaming.shown)) seen.add(floorOf(id));
      const isThere = elevator.state === "opening" && elevator.level === 5;
      if (isThere) atDoor ??= game.streaming.shown;
    });
    expect([...seen].sort()).toEqual([0, 5]);
    const mine = game.exhibits.all.filter(({ id }) => floorOf(id) === 5).map(({ id }) => id);
    expect(atDoor).toEqual(expect.arrayContaining(mine));
    hold(game, {}, 5);
    expect(floors(game.streaming.shown)).toEqual([5]);
  });

  it.each(buildings.map((building) => [building.id, building] as const))(
    "are all of %s on the floor where the visitor stands, and only those",
    async (_, building) => {
      const level = buildingLevel(building);
      const [first] = level.buildings!;
      const { bays } = first!.layout;
      for (const { stand, level: floor } of bays) {
        const streaming = createStreaming({ exhibits: level.exhibits! });
        const visit = { ...outside(stand.at), building: building.id };
        for (let i = 0; i < bays.length; i++) streaming.frame(STEP, visit);
        const wanted = bays.filter((bay) => bay.level === floor).map(({ id }) => id);
        expect([...streaming.shown].sort()).toEqual(wanted.sort());
      }
    },
  );

  it("are those of the next floor before the stairs end", () => {
    const level = buildingLevel(findBuilding("b1"));
    const { climbs } = level.buildings![0]!.layout;
    for (const { points, level: floor } of climbs) {
      const streaming = createStreaming({ exhibits: level.exhibits! });
      // Three quarters of the way up the flight, with some pictures to add everything.
      const [from, to] = [points[0]!, points.at(-1)!];
      const at = { ...to, y: from.y + (to.y - from.y) * 0.75 };
      for (let i = 0; i < 10; i++) streaming.frame(STEP, { ...outside(at), building: "b1" });
      expect(floors(streaming.shown)).toContain(floor + 1);
    }
  });
});

describe("the buildings that are loaded", () => {
  /** Two neighbours with 20 m between their walls. */
  const box = (id: string, x: number): LoadableBuilding => ({
    id,
    ground: { at: vec(x), heading: 0 },
    width: 20,
    depth: 20,
    floors: [0, 6, 10.5],
  });
  const both = () =>
    createStreaming({
      buildings: [box("a1", 0), box("a2", 40)],
      exhibits: [
        { id: "a1.0.hall.one", at: vec(0, 0, 0) },
        { id: "a2.0.hall.one", at: vec(32, 0, 0) },
        { id: "a2.1.room.two", at: vec(40, 6, 0) },
      ],
    });
  const mine = (streaming: Streaming, id: string) =>
    streaming.shown.filter((one) => one.startsWith(id)).sort();

  it("show only their ground floor to somebody who comes near", () => {
    const streaming = both();
    wait(streaming, outside(vec(0, 0, 10 + NEAR + 1)), 1);
    expect(streaming.shown).toEqual([]);
    wait(streaming, outside(vec(0, 0, 10 + NEAR - 1)), 1);
    expect(mine(streaming, "a1")).toEqual(["a1.0"]);
  });

  it("are complete at the door, one floor for each picture, and the neighbour is not", () => {
    const streaming = both();
    const visit = outside(vec(0, 0, 10 + AT_DOOR - 1));
    const counts = Array.from({ length: 8 }, () => {
      streaming.frame(STEP, visit);
      return streaming.shown.length;
    });
    counts.slice(1).forEach((count, i) => expect(count - counts[i]!).toBeLessThanOrEqual(1));
    expect(mine(streaming, "a1")).toEqual(["a1.0", "a1.0.hall.one", "a1.1", "a1.2"]);
    // Its exhibit is near enough, but behind the windows of another building.
    expect(mine(streaming, "a2")).toEqual(["a2.0"]);
  });

  it("load nothing of a neighbour behind the wall but its ground floor", () => {
    const streaming = both();
    // On the first floor, a few metres from the exhibit on the first floor of the neighbour.
    wait(streaming, { at: vec(9, 6, 0), building: "a1", cabin: null }, 6);
    expect(mine(streaming, "a1")).toEqual(["a1.0", "a1.1", "a1.2"]);
    expect(mine(streaming, "a2")).toEqual(["a2.0"]);
  });

  it("do not change again and again while somebody walks between two of them", () => {
    const streaming = both();
    let last = streaming.shown;
    let changes = 0;
    wait(streaming, outside(vec(19, 0, 0)), 6);
    for (let i = 0; i < 40; i++) {
      wait(streaming, outside(vec(i % 2 ? 19 : 21, 0, 0)), 1);
      if (i > 5 && streaming.shown !== last) changes++;
      last = streaming.shown;
    }
    expect(changes).toBe(0);
  });

  it("are free again when nobody is near", () => {
    const streaming = both();
    wait(streaming, { at: vec(), building: "a1", cabin: null }, 2);
    expect(streaming.shown.length).toBeGreaterThan(3);
    wait(streaming, outside(vec(0, 0, 200)), 5);
    expect(streaming.shown).toEqual([]);
  });
});
