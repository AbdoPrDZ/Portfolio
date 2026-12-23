"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AnimationMixer,
  LoopOnce,
  type AnimationAction,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
} from "three";
import type { Game } from "@/sim/game";
import type { Motion } from "@/sim/player/player";
import { clamp, ease, mix } from "@/sim/space";

const MODEL = "/assets/models/visitor.glb";
/**
 * The clips for moving, from slow to fast. `pace` is the speed at which one looks right by itself, and
 * `stride` the metres that two steps cover: together they keep the feet from sliding.
 */
const GAITS = [
  { name: "walk", pace: 1.4, stride: 1.4 },
  { name: "jog", pace: 5.5, stride: 5.5 },
  { name: "sprint", pace: 9, stride: 5.9 },
] as const;
/** The colours of the city, by the name of the material in the file. */
const COLOURS: Record<string, string> = { M_Main: "#f2f6fd", M_Joints: "#2864f5" };
const ONCE = ["jump", "land", "interact"] as const;
const playsOnce = (name: string): name is (typeof ONCE)[number] =>
  (ONCE as readonly string[]).includes(name);
/** How fast the clips that play once are shown. The jump itself does not wait for them. */
const TEMPO: Partial<Record<string, number>> = { jump: 2.2, land: 2.4, interact: 1.4 };

/** Who swims lies on the water, and the clip has them lower than the place of their feet says. */
const LIES = 0.48;

/** Where a foot meets the ground, as a part of the two steps of a clip: the same in all three. */
const PLANTS = [0.02, 0.52];
/** Whether something that goes round from 0 to 1 came by here. */
const passes = (from: number, to: number, at: number) =>
  from <= to ? from < at && at <= to : at > from || at <= to;

type Gait = (typeof GAITS)[number]["name"];
type Clip = Gait | Exclude<Motion, "walk" | "run">;

/** The visitor, moved by the simulation and animated by what they do. */
export function Visitor({ game }: { game: Game }) {
  const { scene, animations } = useGLTF(MODEL, false, false);
  const place = useRef<Group>(null);

  const figure = useMemo(() => {
    const mixer = new AnimationMixer(scene);
    const actions = {} as Record<Clip, AnimationAction>;
    for (const clip of animations) {
      const action = mixer.clipAction(clip);
      action.setEffectiveWeight(clip.name === "idle" ? 1 : 0).play();
      if (playsOnce(clip.name)) {
        action.setLoop(LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      actions[clip.name as Clip] = action;
    }
    return { mixer, actions, phase: 0, last: "idle" as Motion, lies: 0, lands: false };
  }, [scene, animations]);

  useEffect(() => {
    scene.traverse((part) => {
      const mesh = part as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = mesh.receiveShadow = true;
      // The bones move the figure away from the box that Three.js uses to hide what is out of sight.
      mesh.frustumCulled = false;
      const material = mesh.material as MeshStandardMaterial;
      material.color.set(COLOURS[material.name] ?? "#ffffff");
    });
  }, [scene]);

  useFrame((_, delta) => {
    if (!place.current) return;
    const { at, heading } = game.player.view(game.between);
    const { motion, speed } = game.player;
    place.current.position.set(at.x, at.y + lying(figure, motion, delta), at.z);
    place.current.rotation.set(0, heading, 0);
    // So close to the camera, or in front of what they read, the figure would hide the picture. The windows of the
    // cars are dark, so nobody sees who drives.
    place.current.visible =
      motion !== "drive" && game.camera.reach > 0.75 && game.camera.near < 0.3;
    if (!place.current.visible) return;
    const before = figure.phase;
    animate(figure, motion, speed, delta);
    const strength = stepOf(figure, before, motion, speed);
    if (strength) game.noises.make("step", at, strength);
  });

  return (
    <group ref={place}>
      <primitive object={scene} />
    </group>
  );
}

/** How strongly a foot met the ground in this picture. 0 when none did. */
function stepOf(
  figure: { phase: number; lands: boolean },
  before: number,
  motion: Motion,
  speed: number,
) {
  const landed = motion === "land" && !figure.lands;
  figure.lands = motion === "land";
  if (landed) return 1.7;
  const planted = PLANTS.some((plant) => passes(before, figure.phase, plant));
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
  figure.last = motion;

  // Between two paces both clips are shown together, in step with each other.
  const faster = Math.max(
    1,
    GAITS.findIndex(({ pace }) => pace >= speed),
  );
  const [slow, fast] = speed >= 9 ? [GAITS[1], GAITS[2]] : [GAITS[faster - 1]!, GAITS[faster]!];
  const share = clamp((speed - slow.pace) / (fast.pace - slow.pace), 0, 1);
  if (moving) {
    figure.phase = (figure.phase + (speed * delta) / mix(slow.stride, fast.stride, share)) % 1;
  }
  const gait = (name: Clip) => (name === fast.name ? share : name === slow.name ? 1 - share : 0);

  let total = 0;
  const change = ease(moving || motion === "idle" ? 12 : 16, delta);
  for (const [name, action] of Object.entries(actions) as [Clip, AnimationAction][]) {
    const wanted = moving ? gait(name) : Number(name === motion);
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
