import { buildings } from "@/city/data/buildings/index";
import { city } from "@/city/data/city";
import { districts } from "@/city/data/districts";
import { land } from "@/city/data/land";
import { plaza } from "@/city/data/plaza";
import { frame, scatter } from "@/city/kit/flat";
import { groundOf } from "@/city/kit/layout";
import { EDGE_OF } from "@/city/kit/streets";
import { acrossLake, draped, heightAt, softNormalAt, waterAt } from "@/city/kit/terrain";
import {
  avenueBox,
  buildingBox,
  corners,
  entrance,
  onward,
  squareBox,
  type Point,
} from "@/city/plan";
import { cityLevel } from "@/sim/levels/city";
import { VISITOR } from "@/sim/player/player";
import { headingTo, toWorld, vec } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet, hold, play, walkTo } from "../support/play";

const withSquare = districts.filter(({ square }) => square);
const districtOf = (id: string) => districts.find((one) => one.id === id[0])!;

describe("the ground", () => {
  it("is level under every building, its door and its square", () => {
    for (const building of buildings) {
      const district = districtOf(building.id);
      const box = buildingBox(building, district);
      const high = land.plateaus[district.id];
      expect(groundOf(building).at.y).toBeCloseTo(high, 5);
      const [x, y] = entrance(box);
      const door: Point = [x + box.front[0] * 3, y + box.front[1] * 3];
      const wide = { ...box, width: box.width + 3, depth: box.depth + 3 };
      for (const at of [...corners(wide), box.centre, door])
        expect(heightAt(at), building.id).toBeCloseTo(high, 5);
    }
    for (const district of withSquare)
      for (const at of corners(squareBox(district)!))
        expect(heightAt(at)).toBeCloseTo(land.plateaus[district.id], 5);
  });

  it("is level on the plaza, and across every street", () => {
    for (let i = 0; i < 60; i++) {
      const at: Point = [Math.cos(i) * 46, Math.sin(i) * 46];
      expect(heightAt(at)).toBeCloseTo(0, 5);
    }
    for (const district of withSquare) {
      const { depth, width } = avenueBox(district, city)!;
      const at = frame([0, 0], onward(district));
      for (let along = 46; along < 46 + depth; along += 1.5) {
        const [left, middle, right] = [-width / 2, 0, width / 2].map((x) => heightAt(at(x, along)));
        // Triangles that lie across the street lean a little.
        expect(Math.abs(left! - middle!)).toBeLessThan(0.12);
        expect(Math.abs(right! - middle!)).toBeLessThan(0.12);
      }
    }
  });

  it("is never steeper on a street than one metre in seven", () => {
    for (const district of withSquare) {
      const at = frame([0, 0], onward(district));
      for (let along = 46; along < 160; along += 1) {
        const rise = Math.abs(heightAt(at(0, along + 1)) - heightAt(at(0, along)));
        expect(rise).toBeLessThan(1 / 7);
      }
    }
    for (let i = 0; i < 720; i++) {
      const on = (turn: number): Point => [
        Math.cos(turn) * city.ring.radius,
        Math.sin(turn) * city.ring.radius,
      ];
      const [a, b] = [(i / 720) * Math.PI * 2, ((i + 1) / 720) * Math.PI * 2];
      expect(Math.abs(heightAt(on(a)) - heightAt(on(b)))).toBeLessThan(1.14 / 7);
    }
  });

  it("has no steps: every place is about as high as the one beside it", () => {
    const random = scatter(4);
    let worst = 0;
    for (let i = 0; i < 40_000; i++) {
      const at: Point = [(random() - 0.5) * 560, (random() - 0.5) * 560];
      if (Math.hypot(at[0] - land.fall.lip[0], at[1] - land.fall.lip[1]) < 40) continue;
      worst = Math.max(worst, Math.abs(heightAt(at) - heightAt([at[0] + 0.1, at[1]])));
    }
    expect(worst).toBeLessThan(0.2);
  });

  it("has plateaus of different heights, hills and mountains", () => {
    expect(new Set(Object.values(land.plateaus)).size).toBe(districts.length);
    for (const { at, high } of land.hills) expect(heightAt(at)).toBeGreaterThan(high * 0.6);
    expect(heightAt([0, 420])).toBeGreaterThan(20);
  });

  it("carries a street without gaps: its pieces cover the same place and have the same height", () => {
    const at = frame([0, 0], onward(withSquare.find(({ id }) => id === "c")!));
    const piece = [at(-7, 50), at(7, 50), at(7, 118), at(-7, 118)];
    const parts = draped(piece);
    expect(parts.length).toBeGreaterThan(50);
    const areaOf = (points: Point[]) =>
      Math.abs(
        points.reduce((sum, [x, y], i) => {
          const [nx, ny] = points[(i + 1) % points.length]!;
          return sum + (x * ny - nx * y) / 2;
        }, 0),
      );
    const whole = parts.reduce((sum, part) => sum + areaOf(part.map(({ at }) => at)), 0);
    expect(whole).toBeCloseTo(14 * 68, 3);
    for (const { at: place, high } of parts.flat()) expect(high).toBeCloseTo(heightAt(place), 3);
  });
});

describe("the lake", () => {
  const { lake, fall, lookout } = land;

  it("has water in its middle, a shore around it and a fall behind it", () => {
    expect(waterAt(lake.at)).toBeGreaterThan(2);
    expect(waterAt(lookout.at)).toBe(0);
    expect(heightAt(lookout.at)).toBeGreaterThan(lake.level + 0.5);
    for (let i = 0; i < 90; i++) {
      const turn = (i / 90) * Math.PI * 2;
      let r = 1;
      const on = (): Point =>
        [Math.cos(turn) * r, Math.sin(turn) * r].map(
          (part, k) => part + lake.at[k]!,
        ) as unknown as Point;
      while (acrossLake(on()) < 1.13) r += 0.5;
      // Under the fall the rock itself is the shore.
      if (Math.abs(on()[0]) < fall.wide && on()[1] > lake.at[1]) continue;
      // Nowhere does the water stand higher than the ground around it.
      expect(heightAt(on())).toBeGreaterThan(lake.level);
    }
    const drop = heightAt(fall.lip) - heightAt(fall.end);
    expect(drop).toBeGreaterThan(fall.high * 0.7);
    expect(waterAt([fall.lip[0], fall.lip[1] + 5])).toBeGreaterThan(0.2);
  });

  it("carries everybody who swims, and lets them out again", { timeout: 60_000 }, async () => {
    const game = await play(cityLevel(() => false));
    const random = scatter(12);
    let swimmers = 0;
    for (let i = 0; i < 24; i++) {
      const turn = random() * Math.PI * 2;
      const start = toWorld([
        lake.at[0] + Math.cos(turn) * lake.wide * 1.35,
        lake.at[1] + Math.sin(turn) * lake.long * 1.35,
      ]);
      if (softNormalAt([start.x, -start.z]).y < 0.8) continue;
      game.teleport({ at: start, heading: headingTo(start, toWorld(lake.at)) });
      let lowest = Infinity;
      const look = () => {
        const { x, y, z } = feet(game);
        const deep = waterAt([x, -z]);
        // The head stays over the water, and the feet over the ground.
        if (deep > 0) lowest = Math.min(lowest, y + VISITOR.height - (heightAt([x, -z]) + deep));
        expect(y - heightAt([x, -z])).toBeGreaterThan(-0.002);
      };
      hold(game, { y: 1, run: true, jump: i % 2 === 0 }, 5, look);
      expect(lowest).toBeGreaterThan(0.3);
      if (game.player.motion !== "swim") continue;
      swimmers++;
      expect(game.player.speed).toBeLessThan(4);
      hold(game, {}, 1);
      expect(game.player.motion).toBe("float");
      // Back to where they came from.
      expect(walkTo(game, start, { seconds: 20 })).toBe(true);
    }
    expect(swimmers).toBeGreaterThan(8);
  });

  it("lets somebody who falls down with the water swim away", async () => {
    const game = await play(cityLevel(() => false));
    game.teleport({ at: toWorld([fall.lip[0], fall.lip[1] + 3], 18), heading: Math.PI * 2 });
    hold(game, { y: 1 }, 6);
    expect(feet(game).y).toBeLessThan(lake.level);
    expect(walkTo(game, toWorld(lake.at), { seconds: 20 })).toBe(true);
  });

  it("can be reached from the ring road on its path", async () => {
    const game = await play(cityLevel(() => false));
    game.teleport({ at: toWorld([0, city.ring.radius]), heading: Math.PI });
    expect(walkTo(game, toWorld([0, 164]))).toBe(true);
    expect(feet(game).y).toBeCloseTo(lookout.high, 1);
  });
});

describe("the fountain", () => {
  const { fountain } = plaza;

  it("can be walked through, and left on every side", { timeout: 60_000 }, async () => {
    const game = await play(cityLevel(() => false));
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + 0.1;
      const on = (r: number) => toWorld([Math.cos(angle) * r, Math.sin(angle) * r]);
      const [outside, wet] = [
        on(fountain.radius + 2),
        on((fountain.radius + fountain.bowl.radius) / 2),
      ];
      game.teleport({ at: outside, heading: headingTo(outside, wet) });
      expect(walkTo(game, wet)).toBe(true);
      expect(game.player.deep).toBeGreaterThan(0.3);
      hold(game, { y: 1, run: true, jump: true }, 1.5);
      expect(Math.hypot(feet(game).x, feet(game).z)).toBeGreaterThan(fountain.bowl.radius);
      expect(walkTo(game, outside)).toBe(true);
      expect(feet(game).y).toBeCloseTo(0, 2);
    }
  });
});

describe("walking on slopes", () => {
  it("nobody climbs a rock wall, and nobody falls through one", { timeout: 60_000 }, async () => {
    const game = await play(cityLevel(() => false));
    const { mountain } = land;
    for (let i = 0; i < 24; i++) {
      const turn = (i / 24) * Math.PI * 2;
      const start = toWorld([
        mountain.at[0] + Math.cos(turn) * 24,
        mountain.at[1] + Math.sin(turn) * 24,
      ]);
      if (Math.hypot(start.x, start.z) > city.radius - 6) continue;
      game.teleport({ at: start, heading: i });
      let lowest = 0;
      const look = () => {
        const { x, y, z } = feet(game);
        lowest = Math.min(lowest, y - heightAt([x, -z]));
      };
      for (const x of [0, 0.6, -0.6]) hold(game, { x, y: 1, run: true, jump: true }, 1.5, look);
      // They may be in the middle of a long jump: let them come down.
      hold(game, {}, 2, look);
      expect(lowest).toBeGreaterThan(-0.002);
      const { x, y, z } = feet(game);
      expect(y - heightAt([x, -z])).toBeLessThan(1.5);
      expect(Math.hypot(x, z)).toBeLessThan(EDGE_OF(city));
    }
  });

  it("the camera never looks from under the ground", { timeout: 60_000 }, async () => {
    const game = await play(cityLevel(() => false));
    const random = scatter(8);
    let lowest = Infinity;
    for (let i = 0; i < 60; i++) {
      const turn = random() * Math.PI * 2;
      const r = 60 + random() * 205;
      const at = toWorld([Math.cos(turn) * r, Math.sin(turn) * r]);
      if (waterAt([at.x, -at.z]) > 0) continue;
      game.teleport({ at, heading: random() * 7 });
      hold(game, { y: 1 }, 1, () => {
        const eye = game.camera.at;
        lowest = Math.min(lowest, eye.y - heightAt([eye.x, -eye.z]));
      });
    }
    expect(lowest).toBeGreaterThan(0.1);
  });

  it("starts on the ground, also when somebody is put under it", async () => {
    const game = await play(cityLevel(() => false));
    const spot = toWorld(withSquare.find(({ id }) => id === "c")!.position);
    game.teleport({ at: vec(spot.x, 0, spot.z), heading: 0 });
    hold(game, {}, 0.2);
    expect(feet(game).y).toBeCloseTo(land.plateaus.c, 3);
  });
});
