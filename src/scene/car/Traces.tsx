"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { isCalm } from "@/scene/motion";
import { air } from "@/scene/sky/air";
import { CAR } from "@/sim/car/body";
import type { Car, Cars } from "@/sim/car/cars";
import type { Game } from "@/sim/game";
import { clamp, direction, ease, mix, place, vec } from "@/sim/space";
import { createSmoke, FLAMES, STARTS } from "./smoke";
import { createStreaks } from "./streaks";
import { createTracks } from "./tracks";

/** Half the width of the tyres, in metres. */
const WIDE = { front: 0.15, rear: 0.17 };
/** No wheel marks the ground under water. */
const WET = 0.02;
/** Clouds for each second and each wheel, at the strongest. */
const CLOUDS = { road: 19, grass: 12, calm: 0.35 };
const COLOURS = { rubber: [0.97, 0.97, 1], dust: [0.5, 0.4, 0.27] } as const;
/**
 * Where the flames of a boost come out, in metres from the middle of the car, and how long they are: with the turbo, and
 * with the extra turbo.
 */
const PIPES = { side: 0.58, high: 0.36, along: CAR.rear + 0.12, long: 0.95, longer: 1.55 };
const FLAME = { turbo: [0.08, 0.3, 1], extra: [1, 0.3, 0.04] } as const;
/** How much light the flames give to the street. */
const GLOW = { day: 7, night: 6 };

/** Pictures at the start in which everything is drawn. */
const FIRST = 4;

const WHEELS = [1, -1].flatMap((side) => [
  { side, isFront: true, along: CAR.axles.front },
  { side, isFront: false, along: CAR.axles.rear },
]);

/** What a car leaves behind it: marks on the ground, smoke, dust, the flames of its boost, and streaks of light. */
function createTraces(cars: Cars, game: Game) {
  const { land } = game.world;
  const height = (x: number, z: number) => land?.height(x, z) ?? 0;
  const tracks = createTracks(height);
  const smoke = createSmoke();
  const streaks = createStreaks();
  const wheels = WHEELS.map((wheel) => ({
    ...wheel,
    mark: tracks.wheel(wheel.isFront ? WIDE.front : WIDE.rear),
    /** Parts of a cloud that it still has to blow. */
    owes: 0,
  }));
  let last: Car | null = null;
  let burns = 0;
  /** How much of the flames is that of the extra turbo. */
  let hot = 0;
  let drawn = 0;
  const chance = (by: number) => (Math.random() - 0.5) * 2 * by;

  function rolls(car: Car, seconds: number) {
    const { body } = car;
    const { at, heading, slip } = body.view(game.between);
    const goes = direction(heading - slip);
    const { marks, isPaved, speed } = body;
    for (const wheel of wheels) {
      const spot = place(vec(CAR.wheels.side * wheel.side, 0, wheel.along), at, heading);
      const isWet = (land?.water(spot.x, spot.z) ?? 0) > WET;
      const strong = isWet ? 0 : wheel.isFront ? marks.front : marks.rear;
      // A wheel that only rolls over grass is less than one that slides.
      wheel.mark(spot, isPaved ? strong * 0.88 : strong * 0.95, isPaved);

      const blows = isPaved
        ? clamp((strong - 0.45) / 0.5, 0, 1) * CLOUDS.road
        : strong > 0
          ? clamp((Math.abs(speed) - 4) / 6, 0, 1) * mix(0.35, 1, strong) * CLOUDS.grass
          : 0;
      if (wheel.isFront && !isPaved) continue;
      wheel.owes = Math.min(1.5, wheel.owes + blows * (isCalm() ? CLOUDS.calm : 1) * seconds);
      if (blows === 0) wheel.owes = 0;
      while (wheel.owes >= 1) {
        wheel.owes -= 1;
        const own = speed * 0.5;
        smoke.blow({
          at: {
            x: spot.x + chance(0.15),
            y: (land?.height(spot.x, spot.z) ?? at.y) + STARTS,
            z: spot.z + chance(0.15),
          },
          flight: {
            x: goes.x * own + chance(0.9),
            y: 0.5 + Math.random() * 0.7,
            z: goes.z * own + chance(0.9),
          },
          seconds: (isPaved ? 1.2 : 0.9) + Math.random() * 0.8,
          size: (isPaved ? 1.7 : 1.2) + Math.random() * 0.8,
          thick: isPaved ? 0.42 + strong * 0.36 : 0.5,
          colour: isPaved ? COLOURS.rubber : COLOURS.dust,
        });
      }
    }
  }

  function flames(car: Car | null, seconds: number) {
    const goal = car?.body.boost ? 1 : 0;
    const { value: light } = air.uniforms.uTail;
    if (goal === 0 && burns === 0) return;
    burns = mix(burns, goal, ease(goal ? 14 : 9, seconds));
    hot = mix(hot, Number(car?.body.boost === 2), ease(9, seconds));
    if (!car || burns < 0.02) {
      burns = hot = light.y = light.w = 0;
      smoke.quench();
      return;
    }
    const { at, heading, pitch } = car.body.view(game.between);
    const each = FLAMES / 2;
    const flickers = isCalm() ? 1 : 0.82 + Math.random() * 0.36;
    const long = mix(PIPES.long, PIPES.longer, hot) * burns * flickers;
    const { turbo, extra } = FLAME;
    const colour = [0, 1, 2].map((k) => mix(turbo[k]!, extra[k]!, hot)) as [number, number, number];
    light.w = hot;
    // They light up the street and the rear of the car.
    light.y = burns * flickers * mix(GLOW.day, GLOW.night, air.uniforms.uNight.value);
    for (let i = 0; i < FLAMES; i++) {
      const part = (i % each) / (each - 1);
      const along = PIPES.along - part * long;
      const spot = place(
        vec((i < each ? 1 : -1) * PIPES.side, PIPES.high + along * Math.sin(pitch), along),
        at,
        heading,
      );
      smoke.burn(i, {
        at: spot,
        size: mix(0.5, 0.2, part) * (0.6 + 0.4 * burns) * (1 + hot * 0.3),
        thick: burns * mix(1, 0.35, part),
        colour,
      });
    }
  }

  return {
    tracks: tracks.mesh,
    smoke: smoke.points,
    streaks: streaks.mesh,
    frame(seconds: number, half: number) {
      tracks.frame(seconds);
      smoke.frame(seconds, half);
      const { mine } = cars;
      // The strips of one car never go on at another one.
      if (mine !== last)
        for (const wheel of wheels)
          wheel.mark = tracks.wheel(wheel.isFront ? WIDE.front : WIDE.rear);
      last = mine;
      if (mine) rolls(mine, seconds);
      flames(mine, seconds);
      streaks.frame(mine, game.between, seconds, height);
      // In the first pictures they are drawn also without anything to see, so their programs are ready.
      drawn += 1;
      tracks.mesh.visible = drawn <= FIRST || !tracks.isEmpty;
      smoke.points.visible = drawn <= FIRST || !smoke.isEmpty;
    },
    dispose() {
      air.uniforms.uTail.value.y = air.uniforms.uTail.value.w = 0;
      tracks.dispose();
      smoke.dispose();
      streaks.dispose();
    },
  };
}

/** Tyre marks, smoke, flames and streaks of light of the car that the visitor drives. */
export function Traces({ game }: { game: Game }) {
  const { cars } = game;
  const traces = useMemo(() => cars && createTraces(cars, game), [cars, game]);
  useEffect(() => () => traces?.dispose(), [traces]);
  useFrame(({ gl }, delta) => traces?.frame(Math.min(delta, 0.1), gl.domElement.height / 2));
  if (!traces) return null;
  return (
    <>
      <primitive object={traces.tracks} />
      <primitive object={traces.streaks} />
      <primitive object={traces.smoke} />
    </>
  );
}
