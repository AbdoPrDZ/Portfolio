import type { Game } from "@/sim/game";
import { cityLevel } from "@/sim/levels/city";
import { CHAIR_REACH, RESTS } from "@/sim/player/rest";
import { groundDistance, inside, place, turnBetween, type Vec3 } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet, hold, play } from "../support/play";

const level = cityLevel();
const home = level.buildings!.find(({ layout }) => layout.building.id === "b1")!;

/** In the reception of the tower, before a free seat of its sofas. */
async function atSeat() {
  const game = await play(level);
  const inWorld = (at: Vec3) => place(at, home.ground.at, home.ground.heading);
  for (const thing of home.layout.furniture.filter(
    ({ role, level }) => level === 0 && (role === "couch" || role === "armchair"),
  )) {
    const at = inWorld(thing.at);
    const heading = thing.heading + home.ground.heading;
    game.teleport({
      at: { x: at.x + Math.sin(heading) * 1.7, y: at.y + 0.05, z: at.z + Math.cos(heading) * 1.7 },
      heading: heading + Math.PI,
    });
    hold(game, {}, 0.5);
    if (game.offer?.id === "seat.down") return { game, heading, stood: { ...feet(game) } };
  }
  throw new Error("Every seat of the reception is taken");
}
const sitDown = (game: Game) => {
  game.interact();
  hold(game, {}, CHAIR_REACH / 2.6 + RESTS.sitDown + 0.3);
};

describe("sitting", () => {
  it("puts the visitor on the seat, with their back to it, and offers to stand up", async () => {
    const { game } = await atSeat();
    const chair = game.crowd.chair(feet(game))!;
    sitDown(game);
    expect(game.rest.state).toBe("sit");
    expect(game.player.motion).toBe("sit");
    expect(groundDistance(feet(game), chair.at)).toBeLessThan(0.02);
    expect(Math.abs(turnBetween(game.player.view().heading, chair.heading))).toBeLessThan(0.02);
    expect(game.offer?.id).toBe("seat.up");
    // They stay there, however long nobody presses a key.
    hold(game, {}, 5);
    expect(game.rest.state).toBe("sit");
  });

  it("gives them the seat alone, and frees it again", async () => {
    const { game, stood } = await atSeat();
    const chair = game.crowd.chair(stood)!;
    sitDown(game);
    const next = game.crowd.chair(stood);
    expect(next === null || groundDistance(next.at, chair.at) > 0.5).toBe(true);
    game.interact();
    hold(game, {}, RESTS.getUp + 0.3);
    expect(game.rest.holds).toBe(false);
    expect(groundDistance(game.crowd.chair(stood)!.at, chair.at)).toBeLessThan(0.01);
  });

  it("never holds somebody who wants to go: every key to walk gets them up", async () => {
    for (const wish of [{ y: 1 }, { y: -1 }, { x: 1 }, { jump: true }]) {
      const { game } = await atSeat();
      sitDown(game);
      hold(game, wish, 0.1);
      hold(game, wish, RESTS.getUp + 0.2);
      expect(game.rest.holds, JSON.stringify(wish)).toBe(false);
      expect(["sit", "sitDown", "getUp"]).not.toContain(game.player.motion);
    }
  });

  it("lets go of them at once when they walk away before they sit, or are put somewhere else", async () => {
    const { game } = await atSeat();
    game.interact();
    hold(game, {}, 0.05);
    hold(game, { y: 1 }, 0.1);
    expect(game.rest.holds).toBe(false);

    const again = await atSeat();
    sitDown(again.game);
    again.game.teleport(level.start);
    hold(again.game, {}, 0.3);
    expect(again.game.rest.holds).toBe(false);
    expect(again.game.player.motion).toBe("idle");
  });

  it("happens on the floor of the building, not under it or in the air", async () => {
    const { game } = await atSeat();
    sitDown(game);
    const { y } = inside(feet(game), home.ground.at, home.ground.heading);
    expect(Math.abs(y - home.layout.levels[0]!)).toBeLessThan(0.1);
  });
});
