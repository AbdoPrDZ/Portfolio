import type { Elevator } from "@/sim/elevator/elevator";
import type { Game } from "@/sim/game";
import type { Level } from "@/sim/levels/level";
import { STEP } from "@/sim/loop";
import { place, vec } from "@/sim/space";
import type { Solid } from "@/sim/world";
import { expect } from "vitest";
import { feet, hold, play, randomFrom, walkTo } from "./play";

/** One shaft with a landing on each floor, and nothing else. The visitor starts on the lowest landing. */
export function shaftLevel(heights: number[]): Level {
  const top = heights.at(-1)! + 4;
  const wall = (x: number, y: number, z: number, w: number, h: number, d: number): Solid => ({
    kind: "wall",
    at: vec(x, y, z),
    size: vec(w, h, d),
  });
  const all = (x: number, z: number, w: number, d: number) => wall(x, top / 2, z, w, top, d);
  return {
    solids: [
      all(-1.4, 0, 0.2, 2.5),
      all(1.4, 0, 0.2, 2.5),
      all(0, -1.35, 2.6, 0.2),
      all(-2.35, 1.35, 3.3, 0.2),
      all(2.35, 1.35, 3.3, 0.2),
      all(-4, 5, 0.2, 7.5),
      all(4, 5, 0.2, 7.5),
      all(0, 8.8, 8, 0.2),
      ...heights.flatMap((y, i) => [
        { kind: "ground" as const, at: vec(0, y - 0.15, 5), size: vec(8, 0.3, 7.5) },
        wall(
          0,
          (y + 2.4 + (heights[i + 1] ?? top)) / 2,
          1.35,
          1.4,
          (heights[i + 1] ?? top) - y - 2.4,
          0.2,
        ),
      ]),
      { kind: "ground", at: vec(0, -0.9, 0), size: vec(3, 0.2, 3) },
    ],
    draw: [],
    start: { at: vec(0, 0, 4), heading: Math.PI },
    elevators: [
      {
        id: "shaft",
        at: vec(),
        heading: 0,
        width: 2.6,
        depth: 2.5,
        door: { width: 1.4, height: 2.4 },
        floors: heights.map((y, level) => ({ level, title: `Floor ${level}`, y })),
      },
    ],
  };
}

/** Goes on, without a wish, until something is true. */
export function until(game: Game, test: () => boolean, seconds = 40, each?: () => void) {
  for (let time = 0; time < seconds; time += STEP) {
    if (test()) return time;
    hold(game, {}, STEP, each);
  }
  throw new Error(`Waited ${seconds} seconds for: ${test.toString()}`);
}

/** Writes down everything that must never happen. Call `check` after every step. */
export function watch(game: Game, elevator: Elevator) {
  let last = elevator.view(1);
  return {
    check() {
      const now = elevator.view(1);
      const moved = Math.abs(now.y - last.y) > 1e-9;
      if (moved) expect(now.open + last.open, "moves with open doors").toBe(0);
      if (elevator.state === "moving") expect(now.open).toBe(0);
      if (now.open > 0) expect(now.y).toBeCloseTo(elevator.spot.floors[now.floor]!.y, 6);
      if (elevator.holds(feet(game)) && game.player.grounded) {
        expect(Math.abs(feet(game).y - now.y), "feet on the floor").toBeLessThan(0.011);
      }
      expect(elevator.rescues).toBe(0);
      last = now;
    },
  };
}

/** Calls the elevator to the floor where the visitor stands, rides to another floor and walks out. */
export function ride(game: Game, elevator: Elevator, from: number, to: number, check: () => void) {
  const { spot } = elevator;
  const at = (level: number, z: number) =>
    place(vec(0, spot.floors[level]!.y, z), vec(spot.at.x, 0, spot.at.z), spot.heading);
  const level = (i: number) => spot.floors[i]!.level;
  const isOpen = (i: number) => () => elevator.state === "open" && elevator.level === level(i);

  if (!isOpen(from)()) {
    expect(game.offer?.id).toBe(`${spot.id}.call`);
    game.interact();
    until(game, isOpen(from), 60, check);
  }
  expect(walkTo(game, at(from, 0), { seconds: 3 }), `into the cabin on ${from}`).toBe(true);
  expect(game.cabin).toBe(elevator);
  elevator.call(level(to));
  const seconds = until(game, isOpen(to), 60, check);
  expect(walkTo(game, at(to, spot.depth / 2 + 1.3), { seconds: 3 }), `out on ${to}`).toBe(true);
  check();
  expect(feet(game).y).toBeCloseTo(spot.floors[to]!.y, 1);
  return seconds;
}

/** Random rides of a visitor who changes their mind, jumps, runs and shares the elevator with others. */
export async function randomRides(seed: number, count: number) {
  const heights = [0, 4, 8, 12];
  const game = await play(shaftLevel(heights));
  const elevator = game.elevators[0]!;
  const { check } = watch(game, elevator);
  const random = randomFrom(seed);
  const pick = (n: number) => Math.floor(random() * n);
  let here = 0;
  for (let i = 0; i < count; i++) {
    const floor = heights[here]!;
    const start = vec((random() - 0.5) * 3, floor, 3 + random() * 0.8);
    expect(walkTo(game, start, { seconds: 4 }), `ride ${i}`).toBe(true);
    // Somebody else calls it away, now and then.
    if (random() < 0.3) elevator.call(pick(heights.length));
    elevator.call(here);
    until(game, () => elevator.state === "open" && elevator.level === here, 60, check);
    if (random() < 0.1) {
      // Changes their mind on the way in.
      walkTo(game, vec(0, floor, 0.8 + random()), { seconds: 2 });
      hold(
        game,
        { x: random() - 0.5, y: -1, run: random() < 0.5, jump: random() < 0.5 },
        0.6,
        check,
      );
      walkTo(game, vec(0, floor, 2.8), { seconds: 3 });
      elevator.call(here);
      until(game, () => elevator.state === "open" && elevator.level === here, 60, check);
    }
    const spot = vec((random() - 0.5) * 1.2, floor, (random() - 0.6) * 1.2);
    expect(walkTo(game, spot, { seconds: 4, run: random() < 0.3 }), `ride ${i} into`).toBe(true);
    const to = pick(heights.length);
    elevator.call(to);
    if (random() < 0.2) elevator.call(pick(heights.length));
    const restless = random() < 0.2;
    until(
      game,
      () => elevator.state === "open" && elevator.level === to && game.player.grounded,
      90,
      () => {
        check();
        if (restless && random() < 0.02) hold(game, { jump: true }, STEP, check);
      },
    );
    const out = vec((random() - 0.5) * 1.2, heights[to]!, 3);
    expect(walkTo(game, vec(0, heights[to]!, 1.6), { seconds: 4 }), `ride ${i} out`).toBe(true);
    expect(walkTo(game, out, { seconds: 4 }), `ride ${i} away`).toBe(true);
    here = to;
  }
  return elevator.rescues;
}
