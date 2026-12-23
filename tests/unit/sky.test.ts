import { createClock } from "@/sim/sky/clock";
import { PICTURE, skyOf } from "@/sim/sky/sky";
import { spotOf } from "@/sim/sky/spot";
import { moonOf, sunAt, type Spot } from "@/sim/sky/sun";
import { describe, expect, it } from "vitest";

const DEGREE = Math.PI / 180;
const ALGIERS: Spot = { latitude: 36.75, longitude: 3.06 };
const heightAt = (moment: number, spot: Spot) => sunAt(moment, spot).height / DEGREE;
/** The direction on the map in degrees: 0 is north, 90 is east. */
const compassAt = (moment: number, spot: Spot) => {
  const { x, z } = sunAt(moment, spot).direction;
  return (Math.atan2(x, -z) / DEGREE + 360) % 360;
};
const highest = (year: number, month: number, day: number, spot: Spot) =>
  Math.max(
    ...Array.from({ length: 24 * 60 }, (_, i) => heightAt(Date.UTC(year, month, day, 0, i), spot)),
  );

describe("the sun", () => {
  it("is as high at noon as the season says", () => {
    // 90 degrees, less the latitude, and more or less the tilt of the earth.
    expect(highest(2026, 11, 21, ALGIERS)).toBeCloseTo(90 - 36.75 - 23.44, 1);
    expect(highest(2026, 5, 21, ALGIERS)).toBeCloseTo(90 - 36.75 + 23.44, 1);
    expect(highest(2026, 2, 20, ALGIERS)).toBeCloseTo(90 - 36.75, 0);
    expect(highest(2026, 5, 21, { latitude: 23.44, longitude: 0 })).toBeCloseTo(90, 0);
  });

  it("does not set at the north cape in June, and does not rise there in December", () => {
    const cape = { latitude: 71, longitude: 26 };
    const heights = (month: number) =>
      Array.from({ length: 48 }, (_, i) => heightAt(Date.UTC(2026, month, 21, 0, i * 30), cape));
    expect(Math.min(...heights(5))).toBeGreaterThan(0);
    expect(Math.max(...heights(11))).toBeLessThan(0);
  });

  it("rises in the east, is in the south at noon and sets in the west", () => {
    const [morning, noon, evening] = [7, 12, 17].map((hour) =>
      compassAt(Date.UTC(2026, 2, 20, hour), ALGIERS),
    ) as [number, number, number];
    expect(morning).toBeGreaterThan(85);
    expect(morning).toBeLessThan(110);
    expect(Math.abs(noon - 180)).toBeLessThan(6);
    expect(evening).toBeGreaterThan(250);
    expect(evening).toBeLessThan(275);
  });

  it("is in the north at noon south of the equator", () => {
    const sydney = { latitude: -34, longitude: 151 };
    const north = compassAt(Date.UTC(2026, 2, 20, 2), sydney);
    expect(Math.min(north, 360 - north)).toBeLessThan(8);
  });

  it("has a full moon on its other side", () => {
    const sun = sunAt(Date.UTC(2026, 11, 22, 21), ALGIERS);
    expect(sun.height).toBeLessThan(0);
    expect(moonOf(sun).y).toBeCloseTo(-sun.direction.y, 9);
  });
});

describe("the place of the visitor", () => {
  it("comes from the name of the time zone", () => {
    expect(spotOf("Africa/Algiers", 60)).toEqual({ latitude: 37, longitude: 3 });
    expect(spotOf("America/Argentina/Buenos_Aires", -180)).toEqual({
      latitude: -35,
      longitude: -58,
    });
    expect(spotOf("America/Indiana/Indianapolis", -300)).toEqual({ latitude: 35, longitude: -75 });
  });

  it("is still a place when the browser says nothing", () => {
    expect(spotOf("", 0)).toEqual({ latitude: 37, longitude: 0 });
    expect(spotOf("Etc/UTC", 0)).toEqual({ latitude: 37, longitude: 0 });
  });
});

describe("the time in the city", () => {
  /** A clock that starts at this hour, in the time zone of this computer. */
  const at = (hour: number) => {
    let now = new Date(2026, 11, 22, hour).getTime();
    const clock = createClock({ now: () => now, spot: ALGIERS });
    return { clock, pass: (minutes: number) => (now += minutes * 60_000) };
  };

  it("is that of the visitor, and goes on", () => {
    const { clock, pass } = at(14);
    expect(clock.hour).toBeCloseTo(14, 3);
    pass(90);
    expect(clock.hour).toBeCloseTo(15.5, 3);
    expect(clock.chosen).toBeNull();
  });

  it("travels to a chosen hour, stays there, and comes back", () => {
    const { clock, pass } = at(14);
    clock.choose(20);
    expect(clock.hour).toBeCloseTo(14, 3);
    let last = clock.hour;
    for (let i = 0; i < 240; i++) {
      clock.frame(1 / 60);
      expect(clock.hour).toBeGreaterThanOrEqual(last);
      last = clock.hour;
    }
    expect(clock.hour).toBe(20);
    pass(60);
    expect(clock.hour).toBe(20);

    clock.choose(null);
    for (let i = 0; i < 240; i++) clock.frame(1 / 60);
    expect(clock.chosen).toBeNull();
    expect(clock.hour).toBeCloseTo(15, 3);
    pass(30);
    expect(clock.hour).toBeCloseTo(15.5, 3);
  });

  it("can be there at once", () => {
    const { clock } = at(9);
    clock.choose(22.5, true);
    expect(clock.hour).toBe(22.5);
    clock.choose(null, true);
    expect(clock.hour).toBeCloseTo(9, 3);
  });

  it("knows when the sun rises and sets, and when it is highest", () => {
    const { clock } = at(12);
    const [rise, set] = clock.hoursAt(0)!;
    // The shortest days of the year have a little less than ten hours here.
    expect(set - rise).toBeGreaterThan(9);
    expect(set - rise).toBeLessThan(10);
    expect(clock.noon).toBeCloseTo((rise + set) / 2, 0);
    const cape = createClock({
      now: () => new Date(2026, 11, 22, 12).getTime(),
      spot: { latitude: 71, longitude: 26 },
    });
    expect(cape.hoursAt(0)).toBeNull();
  });
});

describe("the sky", () => {
  const skyAt = (height: number) => {
    const sky = skyOf({
      direction: { x: Math.cos(height * DEGREE), y: Math.sin(height * DEGREE), z: 0 },
      height: height * DEGREE,
      stars: 0,
    });
    sky.paint(0, PICTURE.height);
    const colour = (up: number, turn: number) => {
      const row = Math.round(Math.sqrt(up / 90) * (PICTURE.height - 1));
      const column = Math.round((turn / 180) * (PICTURE.width - 1));
      return [...sky.picture.slice((row * PICTURE.width + column) * 4).slice(0, 3)] as [
        number,
        number,
        number,
      ];
    };
    return { sky, colour };
  };
  const bright = ([r, g, b]: number[]) => r! * 0.21 + g! * 0.72 + b! * 0.07;

  it("is blue by day, and red where the sun sets", () => {
    const [r, , b] = skyAt(40).colour(60, 90);
    expect(b).toBeGreaterThan(r * 1.3);
    const [r2, , b2] = skyAt(1).colour(3, 0);
    expect(r2).toBeGreaterThan(b2 * 1.2);
  });

  it("gets darker from noon to midnight, and never quite black", () => {
    const light = [50, 10, 0, -6, -40].map((height) => bright(skyAt(height).colour(45, 90)));
    for (let i = 1; i < light.length; i++) expect(light[i]).toBeLessThan(light[i - 1]!);
    expect(light.at(-1)).toBeGreaterThan(0.02);
  });

  it("has only numbers that a screen can show, at any height of the sun", () => {
    for (let height = -90; height <= 90; height += 7.5) {
      const { sky } = skyAt(height);
      for (const value of sky.picture) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
      const { direction, colour } = sky.light;
      expect(Math.hypot(direction.x, direction.y, direction.z)).toBeCloseTo(1, 5);
      // Light always comes from above, or the shadows would have no end.
      expect(direction.y).toBeGreaterThan(0.04);
      for (const part of [...colour, ...sky.above, ...sky.below])
        expect(part).toBeGreaterThanOrEqual(0);
    }
  });

  it("turns the lamps on in the evening", () => {
    expect(skyAt(10).sky.night).toBe(0);
    expect(skyAt(0).sky.night).toBeGreaterThan(0.3);
    expect(skyAt(-10).sky.night).toBe(1);
  });

  it("throws the shadows away from the sun by day, and away from the moon by night", () => {
    expect(skyAt(20).sky.light.direction.x).toBeGreaterThan(0.9);
    expect(skyAt(-20).sky.light.direction.x).toBeLessThan(-0.9);
  });
});
