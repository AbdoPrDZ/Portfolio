import { buildings } from "@/city/data/buildings/index";
import { city } from "@/city/data/city";
import { districts } from "@/city/data/districts";
import { frame } from "@/city/kit/flat";
import { heightAt } from "@/city/kit/terrain";
import { avenueBox, buildingBox, entrance, onward, squareBox, type Point } from "@/city/plan";
import { cityLevel } from "@/sim/levels/city";
import { toWorld } from "@/sim/space";
import { expect, it } from "vitest";
import { feet, play, walkTo } from "../support/play";

const withSquare = districts.filter(({ square }) => square);

/** Walks along places on the map without a stop, and looks at the ground all the time. */
async function walker() {
  const game = await play(cityLevel());
  return {
    game,
    go(to: Point, what: string) {
      const isThere = walkTo(game, toWorld(to), { run: true, seconds: 60, near: 0.8 });
      const { x, y, z } = feet(game);
      expect(isThere, `${what}: stuck at ${x.toFixed(1)} ${(-z).toFixed(1)}`).toBe(true);
      expect(Math.abs(y - heightAt([x, -z])), what).toBeLessThan(0.02);
    },
  };
}

it(
  "a visitor walks from the pavilion through every street, and along each line to every door",
  { timeout: 120_000 },
  async () => {
    const { go } = await walker();
    /** The circle on the plaza where all lines begin. */
    const r = 19.75;
    let angle = -Math.PI / 2;
    const turnTo = (goal: number) => {
      let turn = goal - angle;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      const steps = Math.ceil(Math.abs(turn) / 0.25);
      for (let i = 1; i <= steps; i++) {
        const now = angle + (turn * i) / steps;
        go([Math.cos(now) * r, Math.sin(now) * r], "the plaza");
      }
      angle = goal;
    };
    go([0, -r], "the plaza");
    for (const district of withSquare) {
      const { width } = squareBox(district)!;
      const at = frame(district.position, onward(district));
      const [ax, ay] = onward(district);
      turnTo(Math.atan2(ay, ax));
      const street = avenueBox(district, city)!;
      go(street.centre, `the street to ${district.id}`);
      go(at(0, 0), `the square of ${district.id}`);
      const beside = width / 2 - 2.55;
      for (const building of buildings.filter(({ id }) => id[0] === district.id)) {
        const box = buildingBox(building, district);
        const [x, y] = entrance(box);
        const before: Point = [x + box.front[0] * 1.2, y + box.front[1] * 1.2];
        const { across, along } = building.position;
        const isAhead = Math.abs(across) < 8;
        const lane: Point[] = isAhead
          ? []
          : [at(Math.sign(across) * beside, 0), at(Math.sign(across) * beside, along)];
        for (const to of lane) go(to, `the way to ${building.id}`);
        go(before, `the door of ${building.id}`);
        for (const to of lane.reverse()) go(to, `the way back from ${building.id}`);
        go(at(0, 0), `the square of ${district.id}`);
      }
      go(street.centre, `the street from ${district.id}`);
      go([ax * r, ay * r], "the plaza");
    }
  },
);

it("a visitor runs once around the city on the ring road", { timeout: 60_000 }, async () => {
  const { game, go } = await walker();
  game.teleport({ at: toWorld([city.ring.radius, 0]), heading: 0 });
  const steps = 72;
  for (let i = 1; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const r = city.ring.radius + (i % 2 ? 2 : -2);
    go([Math.cos(angle) * r, Math.sin(angle) * r], `the ring road at ${i * 5} degrees`);
  }
});
