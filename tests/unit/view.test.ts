import { cityLevel } from "@/sim/levels/city";
import { PEOPLE } from "@/sim/people";
import { NO_INPUT, type Game } from "@/sim/game";
import { STEP } from "@/sim/loop";
import { groundDistance, headingTo, inside, turnBetween } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet, hold, play } from "../support/play";

const level = cityLevel();
const look = (game: Game, turn: number, tilt = 0) =>
  game.frame(STEP, { ...NO_INPUT, look: { turn, tilt, zoom: 0 } });

describe("through the own eyes", () => {
  it("is where the eyes of the visitor are, and shows what is before them", async () => {
    const game = await play(level);
    hold(game, {}, 0.5);
    expect(groundDistance(game.camera.at, feet(game))).toBeGreaterThan(3);
    game.camera.see(true);
    hold(game, {}, 1.5);
    const { at, target, heading } = game.camera;
    expect(groundDistance(at, feet(game))).toBeLessThan(0.2);
    expect(at.y - feet(game).y).toBeCloseTo(1.55 * PEOPLE, 1);
    expect(Math.abs(turnBetween(heading, headingTo(at, target)))).toBeLessThan(0.01);
    // So near the figure is not drawn: nobody sees the inside of their own head.
    expect(game.camera.reach).toBeLessThan(0.05);
    game.camera.see(false);
    hold(game, {}, 2);
    expect(groundDistance(game.camera.at, feet(game))).toBeGreaterThan(3);
  });

  it("looks further up and down than from behind, and walks to where it looks", async () => {
    const game = await play(level);
    game.camera.see(true);
    hold(game, {}, 1);
    look(game, 0, 5);
    expect(game.camera.tilt).toBeGreaterThan(1.25);
    look(game, 0, -10);
    expect(game.camera.tilt).toBeLessThan(-1.2);
    const start = { ...feet(game) };
    look(game, 0.6, 1.2);
    hold(game, { y: 1 }, 1);
    const went = headingTo(start, feet(game));
    expect(Math.abs(turnBetween(went, game.camera.heading))).toBeLessThan(0.1);
  });

  it("sits behind the wheel in a car, turns with it, and sees getting in from outside", async () => {
    const game = await play(level);
    game.camera.follow(true);
    const car = game.cars!.all.find(({ id }) => id === "p")!;
    const { at, heading } = car.body;
    const beside = {
      x: at.x + Math.cos(heading) * 2.4,
      y: at.y,
      z: at.z - Math.sin(heading) * 2.4,
    };
    game.teleport({ at: beside, heading: headingTo(beside, at) });
    game.camera.see(true);
    hold(game, {}, 1);
    game.interact();
    hold(game, {}, 0.7);
    expect(game.cars!.boards).toBe(true);
    expect(groundDistance(game.camera.at, feet(game))).toBeGreaterThan(1);
    hold(game, {}, 4);
    expect(game.cars!.boards).toBe(false);

    const sits = () => {
      const view = car.body.view(game.between);
      const eye = inside(game.camera.at, view.at, view.heading);
      expect(eye.x).toBeCloseTo(0.44, 0);
      expect(Math.abs(eye.x - 0.44)).toBeLessThan(0.2);
      expect(Math.abs(eye.y - 1.335)).toBeLessThan(0.15);
      expect(Math.abs(eye.z + 0.15)).toBeLessThan(0.35);
      return Math.abs(turnBetween(game.camera.heading, view.heading));
    };
    expect(sits()).toBeLessThan(0.05);
    let most = 0;
    hold(game, { x: 1, y: 1 }, 2, () => (most = Math.max(most, sits())));
    expect(most).toBeLessThan(0.05);
    expect(Math.abs(turnBetween(heading, car.body.heading))).toBeGreaterThan(0.3);

    // Who looks to the side sees the street again after a moment.
    look(game, 1);
    expect(sits()).toBeGreaterThan(0.9);
    hold(game, {}, 3.5);
    expect(sits()).toBeLessThan(0.05);
  });
});
