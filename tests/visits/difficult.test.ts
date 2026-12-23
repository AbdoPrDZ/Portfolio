import { LINE_WORDS, type LineKind } from "@/content/schema";
import { lines } from "@/content/lines/index";
import { STEP } from "@/sim/loop";
import { groundDistance, vec } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { visit, type Visit } from "../support/visit";

const isTold = (v: Visit, line: string) => () => v.heard.has(line);
const wait = (v: Visit, seconds: number) => {
  for (let time = 0; time < seconds; time += STEP) v.rest();
};
const tour = (v: Visit, seconds = 600) => {
  v.until(
    "the tour is over",
    () => v.guide.mode === "none",
    () => v.followRobot(),
    seconds,
  );
  expect(v.required.filter((line) => !v.heard.has(line))).toEqual([]);
};

describe("a visitor who does something else", () => {
  it("runs up the stairs while the robot waits in the elevator, and the tour goes on there", async () => {
    const v = await visit("b1");
    v.enter();
    v.guide.choose("lead");
    v.until(
      "the robot waits in the cabin",
      () => v.guide.state === "riding",
      () => {
        if (v.guide.speech.current) v.guide.speech.skip();
        if (v.guide.state === "leading" && v.heard.has("b1.0.reception.room")) v.rest();
        else v.followRobot();
      },
    );
    v.goTo(v.node("lobby", 3), { run: true });
    v.until("the robot explains the third floor", isTold(v, "b1.3.bridge.room"), () =>
      v.followRobot(),
    );
    tour(v);
  });

  it("turns back on the stairs again and again", async () => {
    const v = await visit("c2");
    v.enter();
    v.guide.choose("follow");
    wait(v, 3);
    for (let i = 0; i < 6; i++) {
      const [up, down] = [v.node("lobby", 1), v.node("lobby", 0)];
      const height = 1 + (i % 3) * 1.6;
      let steps = 0;
      v.until(
        "half-way up",
        () => v.here().y > height,
        () => void v.walk(up),
      );
      v.until("a moment", () => steps++ > 40 * i);
      v.goTo(down);
    }
    v.until("the robot is back", () => v.guide.level === 0 && !v.guide.body.flight, v.rest, 20);
    expect(groundDistance(v.here(), v.guide.body.at)).toBeLessThan(12);
  });

  it("leaves in the middle of a sentence, and comes back", async () => {
    const v = await visit("b1");
    v.enter();
    v.guide.choose("lead");
    v.until("it begins to explain", isTold(v, "b1.0.reception.room"), () => v.followRobot());
    wait(v, 2);
    v.leave();
    expect(v.guide.speech.current?.id).toBe("b1.goodbye");
    expect(v.guide.mode).toBe("none");
    const count = v.heard.size;
    // Out for a moment: nobody is greeted again.
    v.goTo({ level: 0, at: vec(0, 0, 11) });
    wait(v, 2);
    expect(v.heard.size).toBe(count);
    v.leave();
    v.until("the robot is home", v.isHome);
    wait(v, 31);
    v.goTo({ level: 0, at: vec(0, 0, 11) });
    expect(v.heard.has("b1.again")).toBe(true);
    v.leave();
    wait(v, 40);
    // The third time it only waves.
    v.goTo({ level: 0, at: vec(0, 0, 11) });
    expect(v.guide.isWaving).toBe(true);
    expect(v.guide.asks).toBe(true);
    expect(v.guide.speech.busy).toBe(false);
  });

  it("takes the other elevator", async () => {
    const v = await visit("b1");
    v.enter();
    v.guide.choose("follow");
    wait(v, 4);
    v.ride(1, 4);
    v.until("the robot is there too", () => v.guide.level === 4, v.rest, 25);
    v.goTo(v.guide.stops.find(({ level }) => level === 4)!);
    v.until("it explains", isTold(v, "b1.4.market.room"));
  });

  it("chooses another floor in the elevator", async () => {
    const v = await visit("b1");
    v.enter();
    v.guide.choose("lead");
    v.until(
      "both are in the cabin",
      () => v.game.cabin !== null,
      () => v.followRobot(),
    );
    v.game.cabin!.call(5);
    v.until(
      "they are on the fifth floor",
      () => v.floor() === 5 && v.game.cabin === null,
      () => v.followRobot(),
    );
    v.until("it explains", isTold(v, "b1.5.practice.room"), () => v.followRobot());
    tour(v);
  });
});

describe("what the visitor asks for", () => {
  it("sends the robot away on the third floor, and calls it again from the fourth", async () => {
    const v = await visit("b1");
    v.enter();
    v.guide.choose("follow");
    v.goTo(v.node("lobby", 3));
    v.until("the robot is there", () => v.guide.level === 3);
    v.guide.choose("stop");
    v.until("it is back at its desk", v.isHome, v.rest, 40);
    v.goTo(v.node("lobby", 4));
    v.guide.choose("follow");
    v.until(
      "it comes",
      () => v.guide.level === 4 && groundDistance(v.here(), v.guide.body.at) < 3.5,
      v.rest,
      30,
    );
  });

  it("is led to one room, hears more, and everything again when asked", async () => {
    const v = await visit("b1");
    v.enter();
    v.guide.takeTo("b1.2.install");
    v.until("it explains", isTold(v, "b1.2.install.room"), () => v.followRobot());
    expect(v.heard.has("b1.1.odoo.room"), "goes straight there").toBe(false);
    expect(v.guide.more).toBe("b1.2.install.more");
    v.guide.choose("more");
    v.rest();
    expect(v.guide.speech.current?.id).toBe("b1.2.install.more");
    v.asked.add("b1.2.install.more");
    v.guide.choose("repeat");
    v.rest();
    expect(v.heard.get("b1.2.install.more")).toBe(2);
    v.asked.add("b1.2.install.room");
    v.guide.choose("here");
    v.rest();
    expect(v.heard.get("b1.2.install.room")).toBe(2);
    v.goTo(v.node("lobby", 2));
    v.asked.add("b1.2.floor");
    v.guide.choose("here");
    v.rest();
    expect(v.guide.speech.current?.id).toBe("b1.2.floor");
    // Nobody asked it to stay, so it goes home after a while.
    v.until("it is back at its desk", v.isHome, v.rest, 60);
  });

  it("skips lines, and the tour is shorter", async () => {
    const v = await visit("b1");
    v.enter();
    v.guide.choose("lead");
    v.until(
      "the tour is over",
      () => v.guide.mode === "none",
      () => {
        if (v.guide.speech.current) v.guide.speech.skip();
        v.followRobot();
      },
      200,
    );
    expect(v.required.filter((line) => !v.heard.has(line))).toEqual([]);
    expect(v.time).toBeLessThan(150);
  });

  it("asks for a second tour after everything is known", async () => {
    const v = await visit("a5");
    v.enter();
    for (let round = 0; round < 2; round++) {
      v.guide.choose("lead");
      tour(v);
      for (const line of [...v.required, "a5.goodbye"]) v.asked.add(line);
    }
    for (const line of v.required) expect(v.heard.get(line), line).toBe(2);
  });

  it("reads and uses an exhibit while the robot waits", async () => {
    const v = await visit("b1");
    v.enter();
    v.guide.choose("lead");
    v.until("it explains", isTold(v, "b1.0.reception.room"), () => v.followRobot());
    v.game.open("b1.0.reception.company");
    const { machine } = v.game.reading!;
    v.until("the line is over", () => !v.guide.speech.busy);
    machine.play();
    v.until("it says something about it", isTold(v, "b1.0.reception.after"), v.rest, 10);
    wait(v, 20);
    expect(v.guide.state, "waits for the reader").toBe("presenting");
    v.game.close();
    tour(v);
  });
});

it("has enough time for the longest lines", async () => {
  const long = Object.fromEntries(
    Object.keys(lines)
      .filter((id) => id.startsWith("d3."))
      .map((id) => [
        id,
        Array(LINE_WORDS[id.split(".").at(-1) as LineKind])
          .fill("word")
          .join(" "),
      ]),
  );
  const v = await visit("d3", { lines: long });
  v.enter();
  v.guide.choose("lead");
  tour(v);
  v.leave();
  v.until("the robot is at its desk", v.isHome);
});
