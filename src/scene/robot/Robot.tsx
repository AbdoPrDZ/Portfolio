"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Quaternion, Vector3, type Group, type Object3D } from "three";
import { PEOPLE } from "@/sim/people";
import { ease, mix, type Vec3 } from "@/sim/space";
import type { Skin } from "@/scene/skins/base";
import { createFigure, prepareFigures, type Clip, type Figure } from "./figure";

const MODEL = "/assets/models/robot.glb";
/** Metres that two steps cover, and the most pairs of steps in a second: faster legs look like a film that runs too fast. */
const STRIDE = { walk: 1.5 * PEOPLE, run: 2.9 * PEOPLE };
const QUICKEST = 2.3;
/** From here on it runs. */
const RUNS = 3.6;

/** From here on the light version is enough, in metres. */
const NEAR = 9;
/** Seconds between two blinks, and for one of them. */
const BLINKS = { every: 4.1, lasts: 0.17 };

/** What a robot does at this moment. */
export type Pose = {
  at: Vec3;
  heading: number;
  /** Metres per second. */
  speed: number;
  isWaving: boolean;
  isTalking: boolean;
  /** A place in the world. */
  pointsAt: Vec3 | null;
  isHidden?: boolean;
};

/** A robot that looks like what it does. `pose` is asked before every picture. */
export function Robot({
  look,
  accent,
  pose,
}: {
  look: Skin["robot"];
  accent: string;
  pose: () => Pose;
}) {
  const model = useGLTF(MODEL, false, false);
  const place = useRef<Group>(null);
  const figure = useMemo(() => {
    const made = createFigure(model, look, accent);
    return { ...made, phase: 0, waved: false, point: 0, talk: 0, clock: 0 };
  }, [model, look, accent]);
  useEffect(() => () => figure.dispose(), [figure]);

  useFrame(({ camera }, delta) => {
    if (!place.current) return;
    const now = pose();
    figure.show(camera.position.distanceTo(from.set(now.at.x, now.at.y + 1, now.at.z)) > NEAR);
    place.current.position.set(now.at.x, now.at.y, now.at.z);
    place.current.rotation.y = now.heading;
    place.current.visible = !now.isHidden;
    move(figure, now, delta);
    place.current.updateMatrixWorld(true);
    gesture(figure, now, delta);
  });
  return (
    <group ref={place}>
      <primitive object={figure.root} />
    </group>
  );
}

type Moving = Figure & {
  phase: number;
  waved: boolean;
  point: number;
  talk: number;
  clock: number;
};

function move(figure: Moving, now: Pose, delta: number) {
  const { actions, mixer } = figure;
  const { speed } = now;
  figure.clock += delta;
  if (now.isWaving && !figure.waved) actions.wave.reset().setEffectiveTimeScale(1.1).play();
  figure.waved = now.isWaving;

  const isMoving = speed > 0.25;
  const run = Math.min(1, Math.max(0, (speed - RUNS + 0.6) / 1.2));
  const stride = mix(STRIDE.walk, STRIDE.run, run);
  figure.phase = (figure.phase + Math.min(QUICKEST, speed / stride) * delta) % 1;
  const wanted: Record<Clip, number> = {
    idle: isMoving || now.isWaving ? 0 : 1,
    walk: isMoving ? 1 - run : 0,
    run: isMoving ? run : 0,
    wave: !isMoving && now.isWaving ? 1 : 0,
    nod: 0,
  };
  let total = 0;
  const change = ease(10, delta);
  for (const [name, action] of Object.entries(actions) as [Clip, Moving["actions"][Clip]][]) {
    const weight = mix(action.getEffectiveWeight(), wanted[name], change);
    action.setEffectiveWeight(weight);
    total += weight;
    if (name === "walk" || name === "run") {
      action.setEffectiveTimeScale(0);
      action.time = figure.phase * action.getClip().duration;
    }
  }
  if (total > 0) {
    for (const action of Object.values(actions)) {
      action.setEffectiveWeight(action.getEffectiveWeight() / total);
    }
  }
  // The movement writes only what changes, so the gestures of the last picture are taken back first.
  for (const { part, turn } of figure.rest) part.quaternion.copy(turn);
  mixer.update(delta);
  for (const { part, turn } of figure.rest) turn.copy(part.quaternion);
}

const [from, to, goal] = [new Vector3(), new Vector3(), new Vector3()];
const [turn, whole, parent] = [new Quaternion(), new Quaternion(), new Quaternion()];

/** Turns a part so that the line from it to its end looks in a direction of the world. */
function aim(part: Object3D, end: Object3D, direction: Vector3, strength: number) {
  part.getWorldPosition(from);
  end.getWorldPosition(to).sub(from).normalize();
  turn.setFromUnitVectors(to, direction);
  part.getWorldQuaternion(whole).premultiply(turn);
  part.parent!.getWorldQuaternion(parent).invert();
  part.quaternion.slerp(parent.multiply(whole), strength);
  part.updateMatrixWorld(true);
}

/** Pointing and talking are not in the file: they are added to the movement after it is played. */
function gesture(figure: Moving, now: Pose, delta: number) {
  const { parts, clock } = figure;
  const { pointsAt } = now;
  // It points when it begins, and again now and then, as people do.
  const isPointing = pointsAt !== null && clock % 7 < 4.2;
  figure.point = mix(figure.point, isPointing ? 1 : 0, ease(6, delta));
  figure.talk = mix(figure.talk, now.isTalking ? 1 : 0, ease(6, delta));

  // It blinks, sometimes twice, and its eyes get a little larger with the words.
  const wait = BLINKS.every * (Math.floor(clock / BLINKS.every) % 3 === 1 ? 0.35 : 1);
  const part = Math.abs(((clock % wait) / BLINKS.lasts) * 2 - 1);
  const words = Math.sin(clock * 11) * Math.sin(clock * 4.3) * 0.05 * figure.talk;
  parts.eyes.scale.set(1 + words, part < 1 ? Math.max(0.06, part) : 1 + words, 1);

  if (figure.talk > 0.01) {
    const beat = Math.sin(clock * 5.2) * 0.5 + Math.sin(clock * 8.7) * 0.5;
    parts.head.rotation.x += beat * 0.07 * figure.talk;
    parts.head.rotation.z += Math.sin(clock * 2.1) * 0.06 * figure.talk;
    parts.torso.rotation.y += Math.sin(clock * 1.7) * 0.07 * figure.talk;
    // The free hand moves with the words.
    const [upper, lower] = parts.left;
    upper.rotation.x -= (0.25 + beat * 0.1) * figure.talk;
    lower.rotation.x -= (0.5 + Math.sin(clock * 3.4) * 0.3) * figure.talk;
    parts.torso.updateMatrixWorld(true);
  }
  if (figure.point > 0.01 && pointsAt) {
    const [upper, lower, hand] = parts.right;
    upper.getWorldPosition(from);
    goal.set(pointsAt.x, pointsAt.y, pointsAt.z).sub(from).normalize();
    aim(upper, lower, goal, figure.point);
    aim(lower, hand, goal, figure.point);
  }
}

/** Makes the bodies while the place loads. */
export function usePreparedRobots(look: Skin["robot"]) {
  const model = useGLTF(MODEL, false, false);
  useMemo(() => prepareFigures(model, look), [model, look]);
}

useGLTF.preload(MODEL, false, false);
