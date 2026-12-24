import { city } from "@/city/data/city";
import { land } from "@/city/data/land";
import {
  backInside,
  besideSeaRoad,
  buoys,
  fromSea,
  fromSeaRoad,
  isAtSeaRoad,
  onSeaRoad,
  roomInside,
  SEA_ROAD,
} from "@/city/kit/coast";
import { heightAt, waterAt } from "@/city/kit/terrain";
import { cityLevel } from "@/sim/levels/city";
import { STEP } from "@/sim/loop";
import type { Point } from "@/city/plan";
import { groundDistance, toPlan } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet, hold, play, randomFrom } from "../support/play";

const { sea } = land;
const { from, to, half } = SEA_ROAD;

describe("the road to the sea", () => {
  it("begins at the ring road, ends at the round place, and has no corner and no step", () => {
    expect(onSeaRoad(from)).toEqual({ at: [0, -from], ahead: [0, -1] });
    expect(onSeaRoad(to).at[0]).toBeCloseTo(0);
    let last = onSeaRoad(from);
    for (let south = from + 1; south <= to; south++) {
      const here = onSeaRoad(south);
      const turned = Math.abs(last.ahead[0] * here.ahead[1] - last.ahead[1] * here.ahead[0]);
      // Never tighter than a bend of 50 m.
      expect(turned, `${south}`).toBeLessThan(1 / 50);
      // Along both of its edges and in its middle never steeper than one in nine.
      for (const across of [-half, 0, half]) {
        const [a, b] = [besideSeaRoad(across, south - 1), besideSeaRoad(across, south)];
        expect(Math.abs(heightAt(a) - heightAt(b)), `${south}`).toBeLessThan(1 / 9);
      }
      // It leans to a side no more than a real road, on which the rain has to run off: 3 %.
      const [left, right] = [besideSeaRoad(-half, south), besideSeaRoad(half, south)];
      expect(Math.abs(heightAt(left) - heightAt(right)), `${south}`).toBeLessThan(0.36);
      last = here;
    }
  });

  it("knows what lies beside it", () => {
    for (const south of [from + 5, 200, 290, to - 5])
      for (const across of [-11, -4, 0, 7]) {
        const at = besideSeaRoad(across, south);
        expect(fromSeaRoad(at)).toBeCloseTo(Math.abs(across), 0);
        expect(isAtSeaRoad(at)).toBe(Math.abs(across) < half);
      }
    expect(isAtSeaRoad([0, -from + 3])).toBe(false);
    expect(isAtSeaRoad([sea.promenade.wide / 2 - 1, sea.promenade.to + 1])).toBe(true);
    expect(isAtSeaRoad([sea.promenade.wide / 2 - 1, sea.promenade.to - 1])).toBe(false);
  });

  it("is dry everywhere, and in front of the promenade there is a beach", () => {
    const { wide, to: edge } = sea.promenade;
    for (let x = -wide / 2; x <= wide / 2; x += 4) {
      expect(waterAt([x, edge])).toBe(0);
      expect(fromSea([x, edge])).toBeGreaterThan(18);
      // Nowhere is a wall between the stones and the sand.
      expect(Math.abs(heightAt([x, edge]) - heightAt([x, edge - 3]))).toBeLessThan(0.7);
    }
  });
});

describe("the border at the sea", () => {
  it("brings back whatever flew too far, to the nearest place inside", () => {
    const random = randomFrom(3);
    for (let i = 0; i < 4000; i++) {
      const at: Point = [(random() - 0.5) * 800, 320 - random() * 1000];
      const back = backInside(at, 12);
      if (roomInside(at) >= 12) expect(back).toEqual(at);
      else expect(roomInside(back)).toBeGreaterThan(11.99);
    }
    expect(roomInside([0, -city.radius - 100])).toBeGreaterThan(80);
    expect(roomInside([0, city.radius + 1])).toBeLessThan(0);
  });

  it("is shown by buoys that all float in deep water", () => {
    const all = buoys();
    expect(all.length).toBeGreaterThan(15);
    for (const at of all) {
      expect(waterAt(at), `${at}`).toBeGreaterThan(1);
      expect(Math.abs(roomInside(at))).toBeLessThan(0.01);
    }
  });

  it(
    "also holds somebody at the highest speed who jumps three times",
    { timeout: 60_000 },
    async () => {
      const game = await play(cityLevel(() => false));
      let [fastest, leapt] = [0, 0];
      // At the hedge, where the rocks begin, between the rocks, and from the beach into the water.
      for (const side of [-1, 1])
        for (const y of [-270, -330, -385, -412, -424, -438]) {
          for (const early of [0.05, 0.3]) {
            const from: Point = [side * (sea.border.half - 38), y];
            const start = { x: from[0], y: heightAt(from) + 0.02, z: -y };
            game.teleport({ at: start, heading: (side * Math.PI) / 2 });
            game.camera.reset((side * Math.PI) / 2);
            const look = () => {
              const at = feet(game);
              fastest = Math.max(fastest, game.player.speed);
              expect(roomInside(toPlan(at)), `${side} ${y} at ${at.x}`).toBeGreaterThan(-3);
            };
            hold(game, {}, 0.3);
            for (let click = 0; click < 3; click++) {
              hold(game, { y: 1, faster: true }, STEP);
              hold(game, { y: 1 }, STEP);
            }
            hold(game, { y: 1 }, 0.9 + early, look);
            // At their highest place each time.
            hold(game, { y: 1, jump: true }, 0.32, look);
            hold(game, { y: 1, jump: true }, 0.44, look);
            hold(game, { y: 1, jump: true }, STEP, look);
            if (game.player.motion === "flip") leapt++;
            hold(game, { y: 1 }, 2.4, look);
            hold(game, {}, 0.8, look);
          }
        }
      expect(fastest).toBeGreaterThan(25);
      // Some of them are in the water or at the wall by then.
      expect(leapt).toBeGreaterThan(8);
    },
  );

  it("lets somebody swim out from the beach and come back on their own feet", async () => {
    const game = await play(cityLevel(() => false));
    game.teleport({ at: { x: 4, y: heightAt([4, -440]) + 0.02, z: 440 }, heading: 0 });
    let deepest = 0;
    hold(game, { y: 1, run: true }, 14, () => {
      const at = feet(game);
      deepest = Math.max(deepest, waterAt([at.x, -at.z]));
      expect(at.y).toBeGreaterThan(sea.level - 1.8);
    });
    expect(deepest).toBeGreaterThan(2);
    const out = feet(game);
    expect(fromSea(toPlan(out))).toBeLessThan(-20);
    game.teleport({ at: out, heading: Math.PI });
    hold(game, { y: 1, run: true }, 16);
    const home = feet(game);
    expect(groundDistance(home, out)).toBeGreaterThan(30);
    expect(waterAt(toPlan(home))).toBeLessThan(0.36);
  });
});

describe("life at the sea", () => {
  it("people can walk along the road and the promenade", async () => {
    const game = await play(cityLevel());
    const places = game.crowd.walks!.places.map(toPlan).filter(([, y]) => y < -city.radius);
    expect(places.length).toBeGreaterThan(40);
    expect(places.some((at) => fromSea(at) < 40)).toBe(true);
  });
});
