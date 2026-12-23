import { LONGEST_RIDE } from "@/sim/elevator/elevator";
import { bestOffer, type Offer } from "@/sim/interaction/offers";
import { STEP } from "@/sim/loop";
import { vec } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet, hold, play, walkTo } from "../support/play";
import { shaftLevel, until, watch } from "../support/rides";

const HEIGHTS = [0, 4.5, 9, 13.5, 18];
async function shaft(heights = HEIGHTS) {
  const game = await play(shaftLevel(heights));
  const [elevator] = game.elevators;
  const { check } = watch(game, elevator!);
  const goIn = () => walkTo(game, vec(0, feet(game).y, 0), { seconds: 3 });
  return { game, elevator: elevator!, check, goIn };
}

describe("an elevator", () => {
  it("goes through all its states in their order", async () => {
    const { game, elevator, check, goIn } = await shaft();
    const seen = [elevator.state];
    const note = () => {
      check();
      if (seen.at(-1) !== elevator.state) seen.push(elevator.state);
    };
    walkTo(game, vec(0, 0, 3));
    game.interact();
    until(game, () => elevator.state === "open", 5, note);
    goIn();
    elevator.call(2);
    until(game, () => elevator.state === "open" && elevator.level === 2, 20, note);
    walkTo(game, vec(0, 9, 5));
    until(game, () => elevator.state === "idle", 20, note);
    expect(seen).toEqual([
      "idle",
      "opening",
      "open",
      "closing",
      "idle",
      "moving",
      "opening",
      "open",
      "closing",
      "idle",
    ]);
  });

  it("stays where it is for nobody, and knows only its own floors", async () => {
    const { game, elevator } = await shaft();
    expect(elevator.call(7)).toBe(false);
    hold(game, {}, 10);
    expect(elevator.state).toBe("idle");
    expect(elevator.view(1)).toEqual({ y: 0, open: 0, floor: 0 });
  });

  it("keeps the doors open for somebody who stands in them", async () => {
    const { game, elevator, check } = await shaft();
    elevator.call(0);
    until(game, () => elevator.state === "open");
    walkTo(game, vec(0, 0, 1.3), { near: 0.1 });
    elevator.call(3);
    hold(game, {}, 20, check);
    expect(elevator.blocked).toBe(true);
    expect(elevator.view(1)).toEqual({ y: 0, open: 1, floor: 0 });
    // Another step into the cabin, and it leaves.
    walkTo(game, vec());
    until(game, () => elevator.state === "open" && elevator.level === 3, 20, check);
  });

  it("opens again for somebody who comes or leaves while the doors close", async () => {
    const { game, elevator, check, goIn } = await shaft();
    elevator.call(0);
    until(game, () => elevator.state === "open");
    goIn();
    elevator.call(4);
    until(game, () => elevator.state === "closing" && elevator.view(1).open < 0.7, 10, check);
    game.camera.reset(0);
    hold(game, { y: 1, run: true }, 0.5, check);
    expect(elevator.holds(feet(game))).toBe(false);
    expect(feet(game).z).toBeGreaterThan(2);

    // It goes up without the visitor, because it was asked to. Then it comes back when it is called.
    until(game, () => elevator.state === "open" && elevator.level === 4, 20, check);
    expect(feet(game).y).toBeCloseTo(0, 2);
  });

  it("answers two calls at once, the nearer one on its way first", async () => {
    const { game, elevator, check } = await shaft();
    const stops: number[] = [];
    const note = () => {
      check();
      if (elevator.state === "opening" && stops.at(-1) !== elevator.level)
        stops.push(elevator.level);
    };
    elevator.call(4);
    elevator.call(2);
    expect(elevator.going.sort()).toEqual([2, 4]);
    until(game, () => elevator.level === 2 && elevator.state === "open", 30, note);
    // Called while it stands on 2: first further up, then back down.
    elevator.call(1);
    until(game, () => elevator.going.length === 0, 60, note);
    expect(stops).toEqual([2, 4, 1]);
  });

  it("takes somebody along who calls from a floor on its way", async () => {
    const { game, elevator, check } = await shaft();
    elevator.call(4);
    until(game, () => elevator.view(1).y > 2, 10, check);
    elevator.call(2);
    const opened = () => elevator.state === "open";
    until(game, opened, 20, check);
    expect(elevator.level).toBe(2);
    until(game, () => opened() && elevator.level === 4, 20, check);
  });

  it("carries a visitor without shaking, also when they jump, and the camera goes with them", async () => {
    const { game, elevator, check, goIn } = await shaft([0, 40]);
    elevator.call(0);
    until(game, () => elevator.state === "open");
    goIn();
    elevator.call(1);
    until(game, () => elevator.state === "moving", 10, check);
    hold(game, {}, 1);
    let last = feet(game).y;
    let speed = 0;
    const eyes = game.camera.at.y - elevator.view(1).y;
    for (let time = 0; elevator.state === "moving"; time += STEP) {
      hold(game, { jump: time > 4 && time < 4 + STEP }, STEP, check);
      const now = elevator.view(1).y;
      if (time < 4) {
        const next = (feet(game).y - last) / STEP;
        // Never backwards, and no change of speed that a person would feel as a knock.
        expect(next).toBeGreaterThan(0);
        if (speed) expect(Math.abs(next - speed)).toBeLessThan(0.2);
        speed = next;
        last = feet(game).y;
        expect(Math.abs(game.camera.at.y - now - eyes)).toBeLessThan(0.12);
      }
      expect(game.camera.at.y).toBeGreaterThan(now + 0.2);
      expect(game.camera.at.y).toBeLessThan(now + 2.6);
      expect(elevator.holds(feet(game))).toBe(true);
    }
    expect(feet(game).y).toBeCloseTo(40, 1);
  });

  it("turns the visitor and the view to the door during a ride", async () => {
    const { game, elevator, goIn } = await shaft();
    game.camera.follow(true);
    elevator.call(0);
    until(game, () => elevator.state === "open");
    goIn();
    expect(Math.cos(game.camera.heading)).toBeLessThan(-0.9);
    elevator.call(4);
    until(game, () => elevator.state === "open" && elevator.level === 4);
    expect(Math.cos(game.player.view().heading)).toBeGreaterThan(0.95);
    expect(Math.cos(game.camera.heading)).toBeGreaterThan(0.9);
  });

  it("opens the doors for somebody who is inside and does nothing", async () => {
    const { game, elevator, check, goIn } = await shaft();
    elevator.call(0);
    until(game, () => elevator.state === "open");
    goIn();
    let closed = 0;
    let longest = 0;
    hold(game, {}, 60, () => {
      check();
      closed = elevator.view(1).open === 1 ? 0 : closed + STEP;
      longest = Math.max(longest, closed);
    });
    expect(longest).toBeLessThan(9);
  });

  it("brings everybody to the nearest floor when it is stuck", async () => {
    const { game, elevator, check, goIn } = await shaft();
    elevator.call(0);
    until(game, () => elevator.state === "open");
    goIn();
    elevator.call(4);
    until(game, () => elevator.view(1).y > 8, 10, check);
    elevator.jam();
    hold(game, {}, 5, check);
    expect(elevator.view(1).y).toBeLessThan(9);
    expect(until(game, () => elevator.state === "open", 40, check)).toBeLessThan(LONGEST_RIDE + 4);
    expect(elevator.level).toBe(2);
    expect(walkTo(game, vec(0, 9, 5), { seconds: 4 })).toBe(true);
    // It works again.
    elevator.call(0);
    until(game, () => elevator.state === "open" && elevator.level === 0, 30, check);
  });

  it("takes somebody out of the shaft who should never have come there", async () => {
    const { game, elevator } = await shaft();
    elevator.call(3);
    until(game, () => elevator.state === "open" && elevator.level === 3, 30);
    game.teleport({ at: vec(0, 4.5, 0), heading: 0 });
    hold(game, {}, 0.1);
    expect(elevator.rescues).toBe(1);
    expect(feet(game).y).toBeCloseTo(4.5, 1);
    expect(feet(game).z).toBeGreaterThan(2);
  });
});

describe("what the visitor can do", () => {
  const offer = (id: string, x: number, z: number, reach = 2.5): Offer => ({
    id,
    label: id,
    at: vec(x, 0, z),
    reach,
    act() {},
  });
  const visitor = { at: vec(), heading: 0 };

  it("chooses the nearest thing in front of them", () => {
    const things = [offer("near", 0, 1.2), offer("far", 0, 2), offer("beside", 1.2, 0)];
    expect(bestOffer(things, visitor)?.id).toBe("near");
    expect(bestOffer(things, { ...visitor, heading: Math.PI / 2 })?.id).toBe("beside");
  });

  it("offers nothing that is too far, behind, or on another floor", () => {
    expect(bestOffer([offer("far", 0, 2.6)], visitor)).toBeNull();
    expect(bestOffer([offer("behind", 0, -2)], visitor)).toBeNull();
    expect(bestOffer([{ ...offer("above", 0, 1), at: vec(0, 4, 1) }], visitor)).toBeNull();
  });
});
