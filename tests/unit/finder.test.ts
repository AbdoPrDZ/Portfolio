import { buildingLevel } from "@/sim/levels/buildings";
import { b1 } from "@/city/data/buildings/b1";
import type { Game } from "@/sim/game";
import { groundDistance, headingTo, inside, place } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet, hold, play, walkTo } from "../support/play";
import { until } from "../support/rides";

const level = buildingLevel(b1);
const home = level.buildings![0]!;
const { layout, ground } = home;

async function inside1() {
  const game = await play(level);
  const at = place(
    { ...layout.greeting.at, z: layout.greeting.at.z - 1 },
    ground.at,
    ground.heading,
  );
  game.teleport({ at: { ...at, y: at.y + 0.05 }, heading: 0 });
  hold(game, {}, 0.3);
  return game;
}
/** Walks from light to light, as somebody does who follows them. */
function follow(game: Game, seconds: number, over: () => boolean) {
  for (let time = 0; time < seconds && !over(); time += 0.25) {
    const next = game.finder.marks.findLast(({ at }) => groundDistance(at, feet(game)) > 0.9);
    if (next) walkTo(game, next.at, { seconds: 0.25, near: 0.1 });
    else hold(game, {}, 0.25);
  }
}
const levelNow = (game: Game) => game.where!.level;

describe("the way to a room", () => {
  it("leads over the elevator to every room of the tower, by lights that are free to walk", async () => {
    const game = await inside1();
    const rooms = layout.rooms.filter((room) => room.level > 0 && room.type !== "outdoor");
    // From the bottom to the top and back again, so that it also goes down.
    for (const { id, level: to } of [rooms[2]!, rooms.at(-1)!, rooms[1]!]) {
      expect(game.goTo(id)).toBe(true);
      hold(game, {}, 0.5);
      if (levelNow(game) !== to) {
        expect(game.finder.marks.length).toBeGreaterThan(1);
        follow(game, 30, () => game.cabin !== null || game.finder.marks.length === 0);
        // The last light is before the door. The visitor walks in by themselves.
        const lift = game.elevators.reduce((best, one) =>
          groundDistance(one.spot.at, feet(game)) < groundDistance(best.spot.at, feet(game))
            ? one
            : best,
        );
        until(game, () => lift.state === "open" && lift.level === levelNow(game), 30);
        walkTo(game, { ...lift.spot.at, y: feet(game).y }, { seconds: 4 });
        expect(game.cabin, id).toBe(lift);
        until(game, () => lift.level === to && lift.state === "open", 40);
        const out = place({ x: 0, y: 0, z: 3 }, lift.spot.at, lift.spot.heading);
        walkTo(game, out, { seconds: 4 });
      }
      expect(levelNow(game), id).toBe(to);
      follow(game, 25, () => game.finder.goal === null);
      expect(game.finder.goal, `arrives at ${id}`).toBeNull();
      const at = inside(feet(game), ground.at, ground.heading);
      const { area } = layout.rooms.find((room) => room.id === id)!;
      expect(at.x > area.x0 - 2.6 && at.x < area.x1 + 2.6, id).toBe(true);
    }
  }, 60_000);

  it("can be stopped, changed, and ends when the visitor leaves", async () => {
    const game = await inside1();
    const [first, second] = layout.rooms.filter((room) => room.level === 2);
    game.goTo(first!.id);
    hold(game, {}, 0.5);
    expect(game.finder.goal?.name).toBe(first!.name);
    game.goTo(second!.id);
    expect(game.finder.goal?.name).toBe(second!.name);
    game.finder.stop();
    expect(game.finder.goal).toBeNull();
    expect(game.finder.marks).toEqual([]);

    game.goTo(first!.id);
    hold(game, {}, 0.5);
    game.teleport(level.start);
    hold(game, {}, 0.5);
    expect(game.finder.goal).toBeNull();
    // Outside there is no list of floors, and no way to a room.
    expect(game.goTo(first!.id)).toBe(false);
    game.choose(true);
    expect(game.choosing).toBe(false);
  });

  it("begins at the sign with the floors, too", async () => {
    const game = await inside1();
    const sign = layout.signs.find(({ kind }) => kind === "directory")!;
    const front = place(
      {
        x: sign.at.x + Math.sin(sign.heading) * 1.6,
        y: 0.05,
        z: sign.at.z + Math.cos(sign.heading) * 1.6,
      },
      ground.at,
      ground.heading,
    );
    const at = place(sign.at, ground.at, ground.heading);
    game.teleport({ at: front, heading: headingTo(front, at) });
    hold(game, {}, 0.4);
    expect(game.offer?.id).toBe("b1.directory");
    game.interact();
    expect(game.choosing).toBe(true);
  });
});
