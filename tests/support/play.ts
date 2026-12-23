import { createGame, NO_INPUT, type Game } from "@/sim/game";
import type { Level } from "@/sim/levels/level";
import { STEP } from "@/sim/loop";
import { groundDistance, headingTo, type Vec3 } from "@/sim/space";
import { afterEach } from "vitest";

const open: Game[] = [];
afterEach(() => {
  for (const game of open.splice(0)) game.dispose();
});

/** A game whose camera does not turn by itself, so "forward" is always the heading that a test sets. */
export async function play(level: Level) {
  const game = await createGame(level);
  game.camera.follow(false);
  open.push(game);
  return game;
}

export type Wish = {
  x?: number;
  y?: number;
  run?: boolean;
  /** Shift was pressed just now. */
  faster?: boolean;
  jump?: boolean;
  /** With a drone. */
  up?: boolean;
  down?: boolean;
};
/** Holds the same keys for some time. `each` is called after every picture. */
export function hold(game: Game, wish: Wish, seconds: number, each?: () => void, frame = STEP) {
  const { x = 0, y = 0, run = false, jump = false, up = false, down = false } = wish;
  const { faster = false } = wish;
  const pictures = Math.round(seconds / frame);
  for (let i = 0; i < pictures; i++) {
    game.frame(frame, {
      ...NO_INPUT,
      intent: {
        ...NO_INPUT.intent,
        move: { x, y },
        run,
        faster: faster && i === 0,
        jump: jump && i === 0,
        brake: jump || up,
        sink: down,
      },
    });
    each?.();
  }
}

export const feet = (game: Game) => game.player.view().at;
/** Walks straight to a place, like a visitor who looks at it. */
export function walkTo(game: Game, to: Vec3, { run = false, seconds = 20, near = 0.3 } = {}) {
  for (let time = 0; time < seconds; time += STEP) {
    if (groundDistance(feet(game), to) < near) return true;
    game.camera.reset(headingTo(feet(game), to));
    hold(game, { y: 1, run }, STEP);
  }
  return false;
}

/** Numbers that look random but are the same in every run. */
export function randomFrom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}
