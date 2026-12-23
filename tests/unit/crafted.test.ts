// The buildings with the finished look: what makes them rich must never be in the way, and never tell too much.
import { buildings } from "@/city/data/buildings/index";
import { bayArea, touch } from "@/city/kit/free";
import { scatter } from "@/city/kit/flat";
import { gardenOf, strip } from "@/city/kit/garden";
import { groundOf, layoutOf } from "@/city/kit/layout";
import { grow, rect } from "@/city/kit/shapes";
import type { Rect } from "@/city/kit/types";
import { projectOf, WALL_PARTS } from "@/city/kit/walls";
import { projects } from "@/content/projects/index";
import { drawProjectWall } from "@/scene/building/projectWall";
import { finalSkin } from "@/scene/skins/final";
import { PEOPLE } from "@/sim/people";
import { direction, inside } from "@/sim/space";
import { afterEach, describe, expect, it, vi } from "vitest";

const crafted = buildings.filter(({ finish }) => finish);

it("is one building for now: the others wait until its look is approved", () => {
  expect(crafted.map(({ id }) => id)).toEqual(["b1"]);
});

describe.each(crafted.map((building) => [building.id, building] as const))("%s", (_, building) => {
  const layout = layoutOf(building);
  const panels = layout.signs.filter(({ kind }) => kind === "project");

  it("tells about the project of a floor on its walls, each part once", () => {
    expect(panels.length).toBeGreaterThan(0);
    for (const level of building.floors.keys()) {
      const own = panels.filter((panel) => panel.level === level);
      const parts = own.map(({ lines }) => lines[1]);
      expect(parts).toEqual(WALL_PARTS.slice(0, parts.length));
      for (const { lines } of own) expect(lines[0]).toBe(projectOf(building, level));
    }
  });

  it("hangs nothing in front of a door or behind an exhibit", () => {
    for (const { at, heading, width, level } of panels) {
      const out = direction(heading);
      const isWide = Math.abs(out.z) > 0.5;
      const area = isWide
        ? rect(at.x - width / 2, at.x + width / 2, at.z - 0.2, at.z + 0.2)
        : rect(at.x - 0.2, at.x + 0.2, at.z - width / 2, at.z + width / 2);
      const others: [string, Rect][] = [
        ...layout.doors
          .filter((door) => door.level === level)
          .map((door): [string, Rect] => [
            door.id,
            rect(
              door.at.x - door.width / 2,
              door.at.x + door.width / 2,
              door.at.z - door.width / 2,
              door.at.z + door.width / 2,
            ),
          ]),
        ...layout.bays
          .filter((bay) => bay.level === level)
          .map((bay): [string, Rect] => [bay.id, bayArea(bay)]),
      ];
      for (const [id, other] of others)
        expect(touch(area, grow(other, 0.05)), `a panel on floor ${level} and ${id}`).toBe(false);
      const room = layout.rooms.find(
        ({ area: { x0, x1, z0, z1 }, level: its }) =>
          its === level && at.x > x0 && at.x < x1 && at.z > z0 && at.z < z1,
      );
      expect(room, "a panel is in a room").toBeDefined();
    }
  });

  it("has doors for everybody who lives here", () => {
    const tallest = 1.83 * PEOPLE;
    for (const { id, height } of layout.doors) expect(height, id).toBeGreaterThan(tallest + 0.05);
  });

  it("grows nothing inside, and nothing in front of a door", () => {
    const ground = groundOf(building);
    const plants = gardenOf(building, layout, ground);
    expect(plants.length).toBeGreaterThan(40);
    const [halfX, halfZ] = [building.size.width / 2, building.size.depth / 2];
    const doors = layout.doors.filter(({ kind }) => kind === "entrance" || kind === "side");
    expect(doors.length).toBeGreaterThan(0);
    for (const plant of plants) {
      const at = inside(plant.at, { ...ground.at, y: 0 }, ground.heading);
      if (at.y > 4) continue;
      expect(Math.abs(at.x) > halfX || Math.abs(at.z) > halfZ, "outside").toBe(true);
      for (const door of doors)
        expect(Math.hypot(at.x - door.at.x, at.z - door.at.z), door.id).toBeGreaterThan(
          door.width / 2 + 0.4,
        );
    }
  });
});

it("a strip is planted from end to end, and nothing stands outside of it", () => {
  for (const area of [rect(0, 9, 0, 1.4), rect(-3, -1.8, -12, 2)]) {
    const plants = strip(area, { step: 0.6, size: 1, bushes: 0.3 }, scatter(5));
    const long = Math.max(area.x1 - area.x0, area.z1 - area.z0);
    expect(plants).toHaveLength(Math.round(long / 0.6));
    for (const { x, z } of plants) {
      expect(x).toBeGreaterThanOrEqual(area.x0);
      expect(x).toBeLessThanOrEqual(area.x1);
      expect(z).toBeGreaterThanOrEqual(area.z0);
      expect(z).toBeLessThanOrEqual(area.z1);
    }
    expect(new Set(plants.map(({ role }) => role)).size).toBe(2);
  }
});

describe("the wall of a project", () => {
  afterEach(() => vi.unstubAllGlobals());

  /** Everything that is written on it. */
  function wordsOn(project: string, part: string) {
    vi.stubGlobal("document", { body: {} });
    vi.stubGlobal("getComputedStyle", () => ({
      fontFamily: "Test",
      getPropertyValue: () => "Test",
    }));
    const written: string[] = [];
    const ctx = new Proxy(
      {},
      {
        get: (_, name) => {
          if (name === "measureText") return (text: string) => ({ width: text.length * 0.05 });
          if (name === "fillText") return (text: string) => written.push(text);
          return () => undefined;
        },
        set: () => true,
      },
    ) as CanvasRenderingContext2D;
    drawProjectWall(ctx, [project, part], { width: 9.6, height: 2.6 }, finalSkin.projectWall);
    return written.join(" ").split(/\s+/);
  }

  it("gives a limited project its name and its general description, and nothing else", () => {
    const limited = projects.filter(({ visibility }) => visibility === "limited");
    expect(limited.length).toBeGreaterThan(0);
    for (const { id, name, summary } of limited) {
      const allowed = new Set(`${name} ${summary}`.split(/\s+/));
      for (const part of WALL_PARTS) {
        const said = wordsOn(id, part);
        expect(said.length).toBeGreaterThan(0);
        for (const word of said) expect(allowed.has(word), word).toBe(true);
      }
    }
  });

  it("introduces a project that is shown with what it is built with", () => {
    const [panel] = crafted.flatMap((building) =>
      layoutOf(building).signs.filter(({ kind }) => kind === "project"),
    );
    const project = projects.find(({ id }) => id === panel!.lines[0])!;
    const said = wordsOn(project.id, "introduction").join(" ");
    expect(said).toContain(project.name);
    if (project.visibility === "show")
      for (const name of project.stack) expect(said).toContain(name);
  });
});
