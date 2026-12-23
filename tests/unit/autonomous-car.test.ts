import {
  CAR,
  CM,
  createAutonomousCar,
  FIELD,
  KNOB,
  PLACES,
  SITUATIONS,
  stopDistance,
  type Doing,
} from "@/sim/exhibits/car";
import { STEP } from "@/sim/loop";
import { turnBetween } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { randomFrom } from "../support/play";

type Car = ReturnType<typeof createAutonomousCar>;
const make = () => createAutonomousCar(() => {});

/** Lets it drive, and answers with everything that it did, in order. */
function drive(car: Car, seconds: number, each?: (time: number) => void) {
  const did: Doing[] = [car.doing];
  for (let time = 0; time < seconds; time += STEP) {
    car.step();
    each?.(time);
    if (car.doing !== did.at(-1)) did.push(car.doing);
  }
  return did;
}
const isOnTrack = ({ at: { x, z } }: Car) =>
  Math.abs(x) <= FIELD.x - CAR.radius + 0.001 && Math.abs(z) <= FIELD.z - CAR.radius + 0.001;

describe("the car from 2019", () => {
  it("turns the knob into 6 to 56 centimetres, as the guide does", () => {
    expect(stopDistance(0)).toBeCloseTo(5.62, 2);
    expect(stopDistance(KNOB)).toBeCloseTo(55.62, 2);
  });

  it("stands still until somebody starts it, and again when they stop it", () => {
    const car = make();
    const { at } = car;
    drive(car, 2);
    expect(car.at).toEqual(at);
    car.start();
    drive(car, 1.5);
    expect(car.at.z).toBeLessThan(at.z - 1);
    car.stop();
    const stopped = car.at;
    drive(car, 2);
    expect(car.at).toEqual(stopped);
  });

  it("drives on while the way is free", () => {
    const car = make();
    car.choose("open");
    car.start();
    expect(drive(car, 4)).toEqual(["start", "drive"]);
  });

  it("stops at the distance of the knob, looks to both sides, and turns to one", () => {
    for (const knob of [0, 297, 704, KNOB]) {
      const car = make();
      car.choose("wall");
      car.turn(knob);
      car.start();
      while (car.doing !== "stop") car.step();
      // It hears the wall in each step, and in one step it goes less than a centimetre.
      expect(car.heard.ahead!).toBeLessThanOrEqual(stopDistance(knob));
      expect(car.heard.ahead!).toBeGreaterThan(stopDistance(knob) - 1);
      const { heading } = car.at;
      const did: Doing[] = [];
      const now = (): Doing => car.doing;
      while (now() !== "drive" && now() !== "back") {
        if (now() !== did.at(-1)) did.push(now());
        car.step();
      }
      const side = car.heard.right! > car.heard.left! ? "right" : "left";
      expect(did).toEqual(["stop", "look-right", "look-left", "look-ahead", `turn-${side}`]);
      expect(turnBetween(heading, car.at.heading)).toBeCloseTo(
        side === "right" ? -Math.PI / 4 : Math.PI / 4,
        2,
      );
    }
  });

  it("turns away from the wall in a corner", () => {
    const car = make();
    car.choose("corner");
    car.start();
    const did = drive(car, 12);
    expect(did).toContain("turn-left");
    expect(
      did.indexOf("turn-right") === -1 || did.indexOf("turn-left") < did.indexOf("turn-right"),
    ).toBe(true);
  });

  it("drives back for two seconds where neither side has room, and gets out with a shorter distance", () => {
    const car = make();
    car.choose("dead-end");
    car.turn(KNOB);
    car.start();
    while (car.doing !== "back") car.step();
    expect(Math.max(car.heard.right!, car.heard.left!)).toBeLessThanOrEqual(stopDistance(KNOB));
    const from = car.at.z;
    let time = 0;
    while (car.doing === "back") {
      car.step();
      time += STEP;
    }
    expect(time).toBeCloseTo(2, 1);
    expect(car.at.z).toBeGreaterThan(from + 0.5);
    // The program tries the same thing again and again: that is how it is written.
    expect(drive(car, 20).filter((doing) => doing === "back").length).toBeGreaterThan(1);
  });

  it("sees a visitor who stands in its way", () => {
    const car = make();
    car.choose("open");
    const { x, z } = car.at;
    car.meet({ x, z: z - 6, radius: 0.35 });
    car.start();
    while (car.doing !== "stop") car.step();
    const gap = car.at.z - CAR.pin - CAR.arm - (z - 6 + 0.35);
    expect(gap / CM).toBeLessThanOrEqual(car.stopsAt);
    expect(gap).toBeGreaterThan(0);
  });

  it("never puts a wall on the car or on a visitor", () => {
    const car = make();
    car.choose("open");
    // One line of the grid is under the car, and another one under the visitor.
    car.start();
    while (car.at.z > 3.8) car.step();
    car.stop();
    const { x, z } = car.at;
    car.meet({ x: 7.4, z: 0, radius: 0.35 });
    PLACES.forEach((_, i) => car.put(i));
    const left = PLACES.filter((_, i) => !car.walls[i]);
    expect(left).toEqual([
      { along: "x", x: -1.25, z: 3.75 },
      { along: "z", x: 7.5, z: 0 },
    ]);
    drive(car, 0.5);
    expect(Math.hypot(car.at.x - x, car.at.z - z)).toBeLessThan(0.02);
  });

  it("offers the place for a wall that somebody looks at", () => {
    const car = make();
    const place = PLACES[car.placeBefore({ x: 3, z: 3 }, Math.PI)!]!;
    expect(place.along).toBe("x");
    expect(place.z).toBeLessThan(3);
    expect(PLACES[car.placeBefore({ x: 3, z: 3 }, Math.PI / 2)!]!.along).toBe("z");
    expect(car.placeBefore({ x: 9.8, z: 0 }, Math.PI / 2)).toBeNull();
  });

  it.each([1, 2, 3, 4])("never leaves the track and never stands in a wall, round %i", (seed) => {
    const random = randomFrom(seed);
    const car = make();
    car.start();
    let still = 0;
    let last = car.at;
    let person = { x: 0, z: 0, heading: 0 };
    for (let time = 0; time < 240; time += STEP) {
      if (random() < 0.004) car.choose(SITUATIONS[Math.floor(random() * SITUATIONS.length)]!);
      if (random() < 0.01) car.turn(random() * KNOB);
      if (random() < 0.02) car.put(Math.floor(random() * PLACES.length));
      if (random() < 0.01) car.take(Math.floor(random() * PLACES.length));
      if (random() < 0.004) car.putAhead();
      // Somebody runs about on the track, and into the car.
      if (random() < 0.02) person = { ...person, heading: random() * 7 };
      person.x = Math.max(-11, Math.min(11, person.x + Math.sin(person.heading) * 8.6 * STEP));
      person.z = Math.max(-11, Math.min(11, person.z + Math.cos(person.heading) * 8.6 * STEP));
      car.meet(seed % 2 ? { x: person.x, z: person.z, radius: 0.35 } : null);
      car.step();
      expect(isOnTrack(car)).toBe(true);
      expect(Number.isFinite(car.at.heading)).toBe(true);
      still = Math.hypot(car.at.x - last.x, car.at.z - last.z) < 0.001 ? still + STEP : 0;
      last = car.at;
      // Looking to both sides takes less than four seconds.
      expect(still).toBeLessThan(8);
    }
  });

  it("finds a way through every situation that has one, at every setting of the knob", () => {
    for (const situation of SITUATIONS) {
      // It has no memory, so it never finds the way out of a dead end. See the next test.
      if (situation === "dead-end") continue;
      for (const knob of [0, 253, 704, KNOB]) {
        const car = make();
        car.choose(situation);
        car.turn(knob);
        car.start();
        const seen = new Set<string>();
        drive(car, 90, () =>
          seen.add(`${Math.round(car.at.x / 2.5)} ${Math.round(car.at.z / 2.5)}`),
        );
        expect(seen.size, `${situation}, ${knob}`).toBeGreaterThan(14);
      }
    }
  });

  it("tries a dead end again and again, until somebody takes a wall away", () => {
    const car = make();
    car.choose("dead-end");
    car.start();
    const did = drive(car, 60);
    expect(did.filter((doing) => doing === "back").length).toBeGreaterThan(3);
    const { z } = car.at;
    // The wall at its end.
    const end = PLACES.findIndex((place, i) => car.walls[i] && place.along === "x" && place.z < z);
    car.take(end);
    let far = z;
    drive(car, 20, () => (far = Math.min(far, car.at.z)));
    expect(far).toBeLessThan(PLACES[end]!.z - 1);
  });
});
