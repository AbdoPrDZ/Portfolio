import { buildings } from "@/city/data/buildings/index";
import { groundDistance } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { randomFrom } from "./play";
import { visit } from "./visit";

/** Somebody who changes their mind all the time. Afterwards the robot has to be with them all the same. */
export function restlessVisits(seeds: number[]) {
  describe.each(seeds)("restless visitor %i", (seed) => {
    const random = randomFrom(seed);
    for (let i = 0; i < 5; i++) random();
    const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
    const building = pick(buildings);

    it(`in ${building.id}`, async () => {
      const v = await visit(building.id);
      const { guide } = v;
      const top = v.layout.levels.length - 1;
      const everything = () => {
        // Whatever they ask for may be said again.
        for (const line of v.heard.keys()) v.asked.add(line);
      };
      v.enter();
      for (let round = 0; round < 14; round++) {
        const act = random();
        if (act < 0.55) {
          everything();
          if (random() < 0.3) guide.takeTo(pick(guide.stops).id);
          else guide.choose(pick(["lead", "follow", "follow", "here", "more", "repeat", "stop"]));
        }
        const end = v.time + 2 + random() * 14;
        const isOver = () =>
          v.time > end && Math.abs(v.here().y - v.layout.levels[v.floor()]!) < 0.05;
        const what = random();
        if (what < 0.35)
          v.until(
            "a while with the robot",
            () => isOver() && !v.game.cabin,
            () => v.followRobot(),
          );
        else if (what < 0.6)
          v.goTo(v.node("lobby", Math.floor(random() * (top + 1))), { run: random() < 0.5 });
        else if (what < 0.75 && top > 0) {
          v.ride(Math.floor(random() * building.elevators), Math.floor(random() * (top + 1)));
        } else if (what < 0.8) {
          if (v.floor() !== 0) v.goTo(v.node("lobby", 0));
          v.leave();
          v.goTo({ level: 0, at: v.layout.greeting.at });
        } else v.goTo(pick(guide.stops));
      }
      everything();
      guide.choose("follow");
      v.goTo(pick(guide.stops));
      v.until(
        "the robot is beside them",
        () => guide.level === v.floor() && groundDistance(guide.body.at, v.here()) < 8,
        v.rest,
        40,
      );
      expect(guide.mode).toBe("follow");
      expect(guide.rescues).toBe(0);
    });
  });
}
