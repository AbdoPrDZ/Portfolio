import { isCalm } from "@/scene/motion";
import { air } from "@/scene/sky/air";
import type { Game } from "@/sim/game";
import { SPEED } from "@/sim/player/player";
import { clamp, direction, ease, mix, type Vec3 } from "@/sim/space";
import { legs } from "./surface";

/** How much light the legs give to the ground around them, by day and at night. */
const GLOW = { day: 7.5, night: 2.6 };
/** The part of the light that they have at a run. All of it comes with the second speed. */
const AT_RUN = 0.4;
/** From the middle between the two legs to one of them, in metres. */
const APART = 0.17;
/** The light of the flames is a little behind the pipes of a car. The one of the legs is in their middle. */
const AHEAD = 0.4;
/** The light on the ground is orange at the third speed, and needs less of it to be seen. */
const HOT = 0.8;
/** Radians for each metre: the light runs up in the legs as fast as they run. */
const RUNS = 1.5;

/** The light in the legs of the visitor, and what it gives to the ground. It uses the light of a car that nobody drives. */
export type Legs = ReturnType<typeof createLegs>;
export function createLegs() {
  const { uTail, uTailAt, uBeamTo, uBeamSide, uNight } = air.uniforms;
  let [shine, trail, hot] = [0, 0, 0];
  return {
    /** How much light stays behind them, from 0 to 1. Nobody at a run is so fast. */
    get trail() {
      return trail;
    },
    /** From 0, when that light is blue, to 1, when it is orange: at the third speed and in the third jump. */
    get hot() {
      return hot;
    },
    frame(game: Game, at: Vec3, heading: number, seconds: number) {
      const { player } = game;
      const runs = clamp((player.speed - SPEED.walk) / (SPEED.run - SPEED.walk), 0, 1);
      const isLit = ["leap", "flip", "slide"].includes(player.motion);
      const goal = player.motion === "swim" ? 0 : mix(runs * AT_RUN, 1, isLit ? 1 : player.rush);
      const streaks = clamp(isLit ? 1 : player.rush * 1.6 - 0.35, 0, 1);
      trail = mix(trail, streaks, ease(streaks > trail ? 9 : 5, seconds));
      shine = mix(shine, goal, ease(goal > shine ? 7 : 3.2, seconds));
      if (shine < 0.004) shine = 0;
      const top = player.motion === "flip" ? 1 : player.flash;
      hot = mix(hot, top, ease(top > hot ? 10 : 4, seconds));
      legs.shine.value = shine;
      legs.hot.value = hot;
      if (!isCalm()) legs.runs.value += player.speed * RUNS * seconds;
      if (game.cars?.mine) return;
      const [ahead, left] = [direction(heading), direction(heading + Math.PI / 2)];
      uTailAt.value.set(at.x + ahead.x * AHEAD, at.y, at.z + ahead.z * AHEAD);
      uBeamTo.value.set(ahead.x, 0, ahead.z);
      uBeamSide.value.set(left.x * APART, 0, left.z * APART);
      const glow = shine * mix(GLOW.day, GLOW.night, uNight.value) * mix(1, HOT, hot);
      uTail.value.set(0, glow, shine > 0 ? 1 : 0, hot);
    },
    dispose() {
      legs.shine.value = legs.hot.value = 0;
      uTail.value.set(0, 0, 0, 0);
    },
  };
}
