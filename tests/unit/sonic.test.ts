import { createSonic } from "@/scene/sonic";
import type { Game } from "@/sim/game";
import { cityLevel } from "@/sim/levels/city";
import { STEP } from "@/sim/loop";
import { vec } from "@/sim/space";
import { Vector3 } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hold, play, type Wish } from "../support/play";

const level = cityLevel();
/** The longest straight street: 210 m to the east. */
const STREET = { at: vec(-216, 0.1, 0), heading: Math.PI / 2 };

/** Whether the visitor asked their computer for less movement. */
const calm = (yes: boolean) => vi.stubGlobal("matchMedia", () => ({ matches: yes }));
afterEach(() => vi.unstubAllGlobals());

/** The city with what bursts in it, without the drones that fly there by themselves. */
async function start() {
  const game = await play(level);
  const sonic = createSonic();
  const eye = new Vector3();
  let blows = 0;
  let seen = 0;
  const each = () => {
    sonic.frame(game, eye, STEP);
    if (sonic.mesh.visible) seen++;
    for (const { id, at } of game.noises.take())
      if (id === "boom" && Math.hypot(at.x - place(game).x, at.z - place(game).z) < 6) blows++;
  };
  const go = (wish: Wish, seconds: number) => hold(game, wish, seconds, each);
  return {
    game,
    go,
    /** How often it burst since the last question. */
    burst: () => [blows, (blows = 0)][0],
    pictures: () => [seen, (seen = 0)][0],
  };
}
const place = (game: Game) => game.player.view().at;

describe("the burst at the highest speed", () => {
  it("comes once for each time that somebody reaches it, and once for a somersault", async () => {
    calm(false);
    const { game, go, burst, pictures } = await start();
    game.teleport(STREET);
    go({}, 0.3);
    go({ y: 1, faster: true }, 0.6);
    go({ y: 1, faster: true }, 1);
    // Neither a run nor the second speed bursts.
    expect(burst()).toBe(0);
    go({ y: 1, faster: true }, 2);
    expect(game.player.flash).toBeGreaterThan(0.9);
    expect(burst()).toBe(1);
    go({}, 2);
    expect(burst()).toBe(0);
    // When nobody is fast any more, nothing is drawn.
    pictures();
    go({}, 0.5);
    expect(pictures()).toBe(0);

    for (let i = 0; i < 2; i++) go({ jump: true, y: 1 }, 0.3);
    expect(burst()).toBe(0);
    go({ jump: true, y: 1 }, 0.3);
    expect(game.player.motion).toBe("flip");
    expect(burst()).toBe(1);
  });

  it("comes for a car with its extra turbo", async () => {
    calm(false);
    const { game, go, burst } = await start();
    const car = game.cars!.all.find(({ id }) => id === "p")!;
    const { at } = car.body;
    game.teleport({ at: vec(at.x, at.y, at.z - 2), heading: 0 });
    go({}, 0.3);
    game.interact();
    go({}, 3);
    expect(game.cars!.mine).toBe(car);
    car.body.put(STREET);
    go({ y: 1 }, 1);
    go({ y: 1, faster: true }, 1);
    expect(burst()).toBe(0);
    go({ y: 1, faster: true }, 1);
    expect(burst()).toBe(1);
  });

  it("is only heard, and not seen, by somebody who wants less movement", async () => {
    calm(true);
    const { game, go, burst, pictures } = await start();
    game.calm = game.drones!.calm = true;
    game.teleport(STREET);
    go({}, 0.5);
    pictures();
    for (let i = 0; i < 3; i++) go({ y: 1, faster: true }, 0.8);
    expect(burst()).toBe(1);
    expect(pictures()).toBe(0);
  });
});
