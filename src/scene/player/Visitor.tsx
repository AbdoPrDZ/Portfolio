"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { AnimationMixer, LoopOnce, type AnimationAction, type Group } from "three";
import type { Game } from "@/sim/game";
import type { Motion } from "@/sim/player/player";
import { RESTS } from "@/sim/player/rest";
import { FLOATS } from "@/sim/player/walker";
import { PEOPLE } from "@/sim/people";
import { clamp, direction, ease, mix, type Vec3 } from "@/sim/space";
import { isCalm } from "@/scene/motion";
import { CALM } from "@/scene/people/person";
import type { Skin } from "@/scene/skins/base";
import { createMemory } from "./bones";
import { createDash } from "./dash";
import { createVisitor } from "./figure";
import { createFlip } from "./flip";
import { createLimbs } from "./limbs";
import { createManner } from "./manner";
import { createPilot } from "./pilot";
import { createSkid } from "./skid";
import { createLegs } from "./legs";
import { isIndoors } from "./surface";
import { createOwnTrail } from "./trail";

const MODEL = "/assets/models/visitor.glb";
/**
 * The clips for moving, from slow to fast. `pace` is the speed at which one looks right by itself, and
 * `stride` the metres that two steps cover: together they keep the feet from sliding. Longer legs make longer steps.
 */
const GAITS = [
  { name: "walk", pace: 1.4 * PEOPLE, stride: 1.4 * PEOPLE },
  { name: "jog", pace: 5.5 * PEOPLE, stride: 5.5 * PEOPLE },
  { name: "sprint", pace: 9 * PEOPLE, stride: 5.9 * PEOPLE },
] as const;
const ONCE = ["jump", "land", "interact", "sitDown", "getUp", "getIn", "getOut"] as const;
const playsOnce = (name: string): name is (typeof ONCE)[number] =>
  (ONCE as readonly string[]).includes(name);
/** How fast the clips that play once are shown. The jump itself does not wait for them. */
const TEMPO: Partial<Record<string, number>> = {
  idle: 1 / CALM,
  jump: 2.2,
  land: 2.4,
  interact: 1.4,
  // The clips of the library take 1.3 and 1.03 seconds.
  sitDown: 1.3 / RESTS.sitDown,
  getUp: 1.03 / RESTS.getUp,
  getIn: 1.3 / 0.72,
  getOut: 1.03 / 0.62,
};

/**
 * Who swims lies in the water: their back just comes out of it. The clip has the hips 0.99 m over the place of the feet,
 * and the water is `FLOATS` over it.
 */
const LIES = FLOATS - (0.99 + 0.1) * PEOPLE;

/** From this speed on the steps get longer than in the clips, in metres per second. */
const LONGER = 10.6;
/** Where a foot meets the ground, as a part of the two steps of a clip: the same in all three. */
const PLANTS = [0.02, 0.52];
/** Where one foot stands under the hips and the other one passes it: from here somebody who stood still sets off. */
const SETS_OFF = [0.25, 0.75];
/** Seconds in which they get up again after a landing, and how deep they go: 1 is as deep as in the library. */
const LANDS = { lasts: 0.46, deep: 0.74 };
/** Here a sprint has its legs furthest from each other. */
const WIDEST = 0.96;
/** The shorter way from one part of a round to another, from -0.5 to 0.5. */
const turnPart = (from: number, to: number) => ((to - from + 1.5) % 1) - 0.5;
/** Whether something that goes round from 0 to 1 came by here. */
const passes = (from: number, to: number, at: number) =>
  from <= to ? from < at && at <= to : at > from || at <= to;

type Gait = (typeof GAITS)[number]["name"];
type Clip = Gait | Exclude<Motion, "walk" | "run" | "slide" | "leap" | "flip" | "fly">;

/** The visitor, moved by the simulation and animated by what they do. */
export function Visitor({ game, skin }: { game: Game; skin: Skin }) {
  const { scene, animations } = useGLTF(MODEL, false, false);
  const place = useRef<Group>(null);

  const figure = useMemo(() => {
    const body = createVisitor(scene, skin.visitor);
    const mixer = new AnimationMixer(body.root);
    const memory = createMemory();
    const limbs = createLimbs(body.root, memory);
    const actions = {} as Record<Clip, AnimationAction>;
    for (const clip of animations) {
      const action = mixer.clipAction(clip);
      action.setEffectiveWeight(clip.name === "idle" ? 1 : 0).play();
      action.setEffectiveTimeScale(TEMPO[clip.name] ?? 1);
      if (playsOnce(clip.name)) {
        action.setLoop(LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      actions[clip.name as Clip] = action;
    }
    return {
      body,
      mixer,
      actions,
      memory,
      manner: createManner(body.root, memory),
      pilot: createPilot(body.root, memory),
      dash: createDash(body.root, limbs),
      skid: createSkid(body.root, limbs),
      flip: createFlip(body.root, limbs),
      legs: createLegs(),
      trail: createOwnTrail(body.root),
      phase: 0,
      last: "idle" as Motion,
      lies: 0,
      lands: false,
      /** Seconds since the last landing. */
      since: Infinity,
      /** How high they were in the last picture, and how fast they fell. */
      fall: { from: 0, speed: 0 },
    };
  }, [scene, animations, skin]);

  useEffect(
    () => () => {
      figure.legs.dispose();
      figure.trail.dispose();
      figure.body.dispose();
    },
    [figure],
  );

  useFrame((_, delta) => {
    if (!place.current) return;
    const { motion, speed } = game.player;
    const driver = motion === "drive" ? game.cars?.driver(game.between) : null;
    const { at, heading } = driver ?? game.player.view(game.between);
    place.current.position.set(at.x, at.y + lying(figure, motion, delta) + game.afloat, at.z);
    place.current.rotation.set(0, heading, 0);
    // So close to the camera, or in front of what they read, the figure would hide the picture. The windows of the
    // cars are dark, so nobody sees who drives, except through an open door.
    // Who flies a drone is seen by it, wherever its camera is.
    const isSeen = game.camera.reach > 0.75 && game.camera.near < 0.3;
    place.current.visible = driver?.isSeen !== false && (motion === "fly" || isSeen);
    // Through their own eyes nobody sees them, but their steps go on.
    if (motion === "drive" && !place.current.visible) {
      figure.trail.hide();
      return;
    }
    isIndoors.value = Number(game.where !== null);
    figure.legs.frame(game, at, heading, delta);
    const before = figure.phase;
    const landed = falling(figure, motion, at.y, delta);
    figure.memory.undo();
    animate(figure, shownFor(figure, motion, delta), speed, delta);
    const strength = stepOf(figure, before, motion, speed, game.player.drift);
    if (strength) game.noises.make("step", at, strength);
    const { visible } = place.current;
    const ground = game.player.grounded ? groundUnder(game, at) : null;
    const trails = () => {
      const left = direction(heading + Math.PI / 2);
      const height = game.world.land?.height ?? (() => at.y);
      figure.trail.frame(at, left, figure.legs, height, visible);
    };
    if (!visible) return trails();
    figure.manner.frame(
      place.current,
      {
        motion,
        heading,
        velocity: game.player.velocity,
        view: game.camera,
        ground,
        landed,
        isCalm: isCalm(),
      },
      delta,
    );
    const { velocity, drift } = game.player;
    const flash = motion === "run" ? game.player.flash : 0;
    figure.dash.frame(place.current, { flash, drift, heading, ground }, delta);
    figure.skid.frame(place.current, { slides: motion === "slide", velocity, ground }, delta);
    const flips = motion === "flip";
    figure.flip.frame(place.current, { flips, heading, isCalm: isCalm() }, delta);
    figure.pilot.frame(place.current, game.drones?.dressing ?? null, delta);
    trails();
  });

  return (
    <>
      <group ref={place} scale={PEOPLE}>
        <primitive object={figure.body.root} />
      </group>
      <primitive object={figure.trail.mesh} />
    </>
  );
}

/** Where the ground under somebody faces: that of the city, or a floor, a ramp or stairs. */
function groundUnder({ world }: Game, { x, y, z }: Vec3) {
  const { land } = world;
  if (land && Math.abs(y - land.height(x, z)) < 0.04) return land.normal(x, z);
  return world.surface({ x, y: y + 0.25, z }, 0.6);
}

/** How fast they came down, in the picture in which they land. Otherwise 0. */
function falling(
  { fall }: { fall: { from: number; speed: number } },
  motion: Motion,
  y: number,
  delta: number,
) {
  const isUp = motion === "jump" || isLong(motion) || motion === "fall";
  const landed = isUp ? 0 : fall.speed;
  // The last picture may show only a part of a step, so the fastest one counts.
  fall.speed = isUp && delta > 0 ? Math.max(fall.speed, (fall.from - y) / delta) : 0;
  fall.from = y;
  return landed;
}

/** A jump that began in the air: the second one, and the somersault. */
const isLong = (motion: Motion) => motion === "leap" || motion === "flip";

/** What is shown for what they do. */
function shownFor(figure: { since: number }, motion: Motion, delta: number): Motion {
  figure.since = motion === "land" && figure.since > LANDS.lasts ? 0 : figure.since + delta;
  // The simulation lets them go at once, and whoever stays has time to stand up.
  if (motion === "idle" && figure.since < LANDS.lasts) return "land";
  // They stand there, and only their hands have something to do. Who slides is moved by `skid.ts`.
  return motion === "fly" || motion === "slide" ? "idle" : motion;
}

/** How strongly a foot met the ground in this picture. 0 when none did. */
function stepOf(
  figure: { phase: number; lands: boolean },
  before: number,
  motion: Motion,
  speed: number,
  drift: number,
) {
  const landed = motion === "land" && !figure.lands;
  figure.lands = motion === "land";
  if (landed) return 1.7;
  // In a jump no foot meets the ground, and in a drift it stays there and slides.
  const isApart = isLong(motion) || Math.abs(drift) > 0.5;
  const planted = !isApart && PLANTS.some((plant) => passes(before, figure.phase, plant));
  return planted ? clamp(0.55 + speed / 14, 0.5, 1.2) : 0;
}

/** How much higher the figure is than its feet, because it lies on the water. */
function lying(figure: { lies: number }, motion: Motion, delta: number) {
  figure.lies = mix(figure.lies, Number(motion === "swim"), ease(6, delta));
  return figure.lies * LIES;
}

function animate(
  figure: {
    mixer: AnimationMixer;
    actions: Record<Clip, AnimationAction>;
    phase: number;
    last: Motion;
  },
  motion: Motion,
  speed: number,
  delta: number,
) {
  const { actions, mixer } = figure;
  const moving = motion === "walk" || motion === "run";
  if (motion !== figure.last && playsOnce(motion)) {
    actions[motion]
      .reset()
      .setEffectiveTimeScale(TEMPO[motion] ?? 1)
      .play();
  }
  if (moving && figure.last === "idle") figure.phase = SETS_OFF[Number(figure.phase > 0.5)]!;
  figure.last = motion;

  // Between two paces both clips are shown together, in step with each other.
  const faster = Math.max(
    1,
    GAITS.findIndex(({ pace }) => pace >= speed),
  );
  const [slow, fast] = speed >= 9 ? [GAITS[1], GAITS[2]] : [GAITS[faster - 1]!, GAITS[faster]!];
  const share = clamp((speed - slow.pace) / (fast.pace - slow.pace), 0, 1);
  if (moving) {
    // At the second speed their steps get longer too: nobody can move their legs so fast.
    const long = Math.max(1, speed / LONGER);
    const stride = mix(slow.stride, fast.stride, share) * long ** 0.6;
    figure.phase = (figure.phase + (speed * delta) / stride) % 1;
  }
  const gait = (name: Clip) => (name === fast.name ? share : name === slow.name ? 1 - share : 0);
  // In a long jump the legs stay as far from each other as in the longest step.
  if (isLong(motion)) {
    const wide = figure.phase > 0.25 && figure.phase < 0.75 ? WIDEST + 0.5 : WIDEST;
    figure.phase = (figure.phase + turnPart(figure.phase, wide) * ease(9, delta) + 1) % 1;
  }

  let total = 0;
  // Who stops takes a moment to find their stand.
  const change = ease(moving ? 13 : motion === "idle" ? 8.5 : 16, delta);
  const stands = (name: Clip) => {
    if (isLong(motion)) return Number(name === "sprint");
    if (motion !== "land") return Number(name === motion);
    return name === "land" ? LANDS.deep : name === "idle" ? 1 - LANDS.deep : 0;
  };
  for (const [name, action] of Object.entries(actions) as [Clip, AnimationAction][]) {
    const wanted = moving ? gait(name) : stands(name);
    action.setEffectiveWeight(mix(action.getEffectiveWeight(), wanted, change));
    total += action.getEffectiveWeight();
    if (GAITS.some((other) => other.name === name)) {
      action.setEffectiveTimeScale(0);
      action.time = figure.phase * action.getClip().duration;
    }
  }
  // Without this the figure would lean towards its first pose, with the arms out.
  if (total > 0) {
    for (const action of Object.values(actions)) {
      action.setEffectiveWeight(action.getEffectiveWeight() / total);
    }
  }
  mixer.update(delta);
}

useGLTF.preload(MODEL, false, false);
