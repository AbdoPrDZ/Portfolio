import { buildings } from "@/city/data/buildings/index";
import { avenueBox, buildingBox, entrance } from "@/city/plan";
import { city } from "@/city/data/city";
import { districtOf } from "@/city/places";
import { cityLevel } from "@/sim/levels/city";
import { groundDistance, toWorld, vec, type Vec3 } from "@/sim/space";
import { expect, it } from "vitest";
import { feet, walkTo } from "../support/play";
import { visit } from "../support/visit";

const tower = buildings.find(({ id }) => id === "b1")!;

/** What is loaded of the tower. */
const loaded = (shown: readonly string[]) => shown.filter((id) => id.startsWith("b1")).sort();

it("a visitor goes from the plaza to the top of the tower with Ledger, and back", async () => {
  const v = await visit("b1", { level: cityLevel() });
  const { game, guide } = v;
  game.teleport({ at: vec(-15, 0, 9), heading: 2 });
  const start = feet(game);
  v.until("the plaza is loaded", () => v.time > 6);
  expect(loaded(game.streaming.shown)).toEqual([]);
  expect(game.where).toBeNull();
  expect(guide.isVisited).toBe(false);

  // Around the basin, along the blue line, and to the door.
  const district = districtOf(tower);
  const street = avenueBox(district, city)!;
  const door = toWorld(entrance(buildingBox(tower, district)));
  const way: Vec3[] = [
    vec(-6, 0, 12),
    vec(12, 0, 8),
    toWorld(street.centre),
    { ...door, x: door.x - 8 },
  ];
  for (const [i, to] of way.entries()) {
    expect(walkTo(game, to, { run: true, seconds: 40, near: 0.8 }), `part ${i}`).toBe(true);
  }
  // Nothing of the tower was in the memory while the visitor was on the plaza, and now all its floors are.
  expect(loaded(game.streaming.shown)).toEqual(
    [...tower.floors.keys()]
      .map((level) => `b1.${level}`)
      .concat("b1.0.reception.company")
      .sort(),
  );

  v.enter();
  guide.choose("lead");
  let highest = 0;
  v.until(
    "the tour is over",
    () => guide.mode === "none",
    () => {
      v.followRobot();
      highest = Math.max(highest, v.floor());
    },
    600,
  );
  expect(highest).toBe(tower.floors.length - 1);
  expect(v.required.filter((line) => !v.heard.has(line))).toEqual([]);
  if (v.floor() > 0) v.goTo(v.node("lobby", 0));
  v.leave();
  expect(v.heard.has("b1.goodbye")).toBe(true);

  for (const to of [...way].reverse()) {
    expect(walkTo(game, to, { run: true, seconds: 40, near: 0.8 })).toBe(true);
  }
  expect(walkTo(game, start, { seconds: 20 })).toBe(true);
  expect(groundDistance(feet(game), start)).toBeLessThan(0.4);
  expect(game.where).toBeNull();
  expect(loaded(game.streaming.shown)).toEqual([]);
  expect(v.isHome()).toBe(true);
});
