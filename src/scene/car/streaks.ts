import { createTrail, type Ribbon } from "@/scene/trail";
import { CAR, PACE } from "@/sim/car/body";
import type { Car } from "@/sim/car/cars";
import { clamp, direction, ease, mix } from "@/sim/space";

// The light that stays behind a fast car: red from its rear lamps, and from its sides, its wheels and its roof blue with
// the turbo and orange with the extra turbo.

/** Where each begins, in metres from the middle of the car on the ground: to the left, up, and to the front. */
type Start = Ribbon & { at: [side: number, up: number, along: number] };
const both = ({ at: [side, up, along], ...ribbon }: Start): Start[] => [
  { ...ribbon, at: [side, up, along] },
  { ...ribbon, at: [-side, up, along] },
];
const RIBBONS: Start[] = [
  ...both({ at: [0.74, 0.86, CAR.rear + 0.06], wide: 0.13, bright: 0.9, long: 8.5, red: 1 }),
  ...both({ at: [CAR.side - 0.06, 0.74, -1.5], wide: 0.07, bright: 0.8, long: 7.5 }),
  ...both({
    at: [CAR.wheels.side + 0.08, 0.2, CAR.axles.rear - 0.3],
    wide: 0.17,
    bright: 1,
    long: 9,
  }),
  { at: [0, 1.18, CAR.rear + 0.5], wide: 0.6, bright: 0.2, long: 6 },
];
/** Metres per second from which it can be seen, and what is there without a boost, at the highest speed. */
const FROM = 20;
const USUAL = 0.5;
/** With the extra turbo they are so much longer. */
const LONGER = 0.9;

export function createStreaks() {
  const trail = createTrail(RIBBONS, { wide: 2.3, long: 12, lines: 0.44 }, 0.62);
  let [shines, hot] = [0, 0];
  return {
    ...trail,
    frame(
      car: Car | null,
      between: number,
      seconds: number,
      ground: (x: number, z: number) => number,
    ) {
      if (!car) shines = hot = 0;
      const { speed = 0, boost = 0 } = car?.body ?? {};
      const fast = clamp((speed - FROM) / (PACE.road[0] - FROM), 0, 1);
      shines = mix(shines, fast * (boost ? 1 : USUAL), ease(boost ? 7 : 3, seconds));
      const isExtra = boost === 2;
      hot = mix(hot, Number(isExtra), ease(isExtra ? 8 : 3.5, seconds));
      const { at, heading, pitch } = car?.body.view(between) ?? NOWHERE;
      const [ahead, left] = [direction(heading), direction(heading + Math.PI / 2)];
      trail.frame(
        at,
        shines,
        (i, to) => {
          const [side, up, along] = RIBBONS[i]!.at;
          to.set(
            at.x + left.x * side + ahead.x * along,
            at.y + up + along * Math.sin(pitch),
            at.z + left.z * side + ahead.z * along,
          );
        },
        ground,
        { hot, stretch: 1 + hot * LONGER },
      );
    },
  };
}
const NOWHERE = { at: { x: 0, y: 0, z: 0 }, heading: 0, pitch: 0 };
