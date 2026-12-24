"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { Color, Frustum, Matrix4, Quaternion, Sphere, Vector3, type Camera } from "three";
import type { Skin } from "@/scene/skins/base";
import type { Person } from "@/sim/crowd/crowd";
import type { Game } from "@/sim/game";
import { PEOPLE } from "@/sim/people";
import { tell } from "@/store/loading";
import { clamp, groundDistance, place, type Vec3 } from "@/sim/space";
import { isInThePicture } from "@/scene/robot/Robots";
import { createMany, loadFigures, type Clip, type Drawn, type Figures } from "./figures";
import { looks } from "./surface";

const MODEL = "/assets/models/people.bin";
/** From here on the light version is enough, in metres. */
const NEAR = 13;
/** Behind the camera their shadows can still be in the picture up to here. */
const SHADOWS = 15;
/** More than there ever are: those in the streets, and those on three floors. */
const MOST = 40;
/** Seconds from one movement into the next one. */
const TURNS = 0.28;
/** Metres per second at which the feet of a movement stay on the ground. */
const PACES = { walk: 1.05, stroll: 1.05, run: 5.4 };
const UP = new Vector3(0, 1, 0);

type Shown = {
  clip: Clip;
  /** Seconds in this movement. */
  time: number;
  /** The row where the last movement ended, and how far it is over. */
  last: number;
  part: number;
  /** 0 while it would only hide what the visitor looks at. */
  free: number;
  body: Color;
  second: Color;
};

function clipOf({ citizen }: Person, speed: number): Clip {
  const { doing, speaks, look } = citizen;
  if (doing === "walk") return speed > 0.12 ? look.style : "stand";
  if (doing === "sit") return speaks ? "sitTalk" : "sit";
  if (doing === "stand") return speaks ? "talk" : speed > 0.25 ? look.style : "stand";
  return doing;
}

/** What the inhabitants look like, from what they do. */
function createStage(figures: Figures, skin: Skin) {
  const kinds = figures.kinds.map(({ near, far }) => ({
    near: { many: createMany(near.clone(), MOST), drawn: [] as Drawn[] },
    far: { many: createMany(far.clone(), MOST), drawn: [] as Drawn[] },
  }));
  const all = kinds.flatMap(({ near, far }) => [near, far]);
  const shown = new Map<number, Shown>();
  const { looks: colours } = skin.crowd;
  looks.uJoints.value.set(skin.crowd.joints);
  looks.uGlow.value.set(skin.crowd.light);
  const [frustum, view, ball] = [
    new Frustum(),
    new Matrix4(),
    new Sphere(new Vector3(), 1.3 * PEOPLE),
  ];
  const [turn, size, spot] = [new Quaternion(), new Vector3(), new Vector3()];
  const eye: Vec3 = { x: 0, y: 0, z: 0 };

  function step(person: Person, seconds: number, speed: number, since: number): Shown {
    const { id, look } = person.citizen;
    let one = shown.get(id);
    const clip = clipOf(person, speed);
    if (!one) {
      // The second time a body comes in the same colour, its arms and legs have another one.
      const turn = Math.floor(look.colours / colours.length);
      const [body] = colours[(look.colours * 4) % colours.length]!;
      const [, second] = colours[(look.colours * 4 + turn * 2) % colours.length]!;
      one = {
        clip,
        time: (id * 0.73) % 2.5,
        last: 0,
        part: 1,
        free: 1,
        body: new Color(body),
        second: new Color(second),
      };
      shown.set(id, one);
    }
    if (clip !== one.clip) {
      const { start, rows, seconds: long } = figures.clips[one.clip];
      one.last = start + Math.floor(clamp((one.time % long) / long, 0, 0.999) * rows);
      one.part = 0;
      one.clip = clip;
      one.time = 0;
    }
    one.part = Math.min(1, one.part + seconds / TURNS);
    const pace = PACES[clip as keyof typeof PACES];
    if (figures.clips[clip].ends) one.time = since;
    else one.time += pace ? (seconds * speed) / (pace * look.size * PEOPLE) : seconds;
    return one;
  }

  return {
    meshes: all.map(({ many }) => many.mesh),
    draw(game: Game, camera: Camera, seconds: number) {
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(view);
      Object.assign(eye, { x: camera.position.x, y: camera.position.y, z: camera.position.z });
      for (const one of all) one.drawn.length = 0;
      const known = new Set<number>();
      for (const person of game.crowd.people) {
        const { citizen, ground, room } = person;
        known.add(citizen.id);
        const { at, heading, head, seen, speed, since } = citizen.view(game.between);
        const one = step(person, seconds, speed, since);
        const world = ground ? place(at, ground.at, ground.heading) : at;
        const hides = isInThePicture(game, world);
        one.free = clamp(one.free + (hides ? -seconds : seconds) * 5, 0, 1);
        const there = seen * one.free;
        const away = groundDistance(world, eye);
        ball.center.set(world.x, world.y + 0.9 * PEOPLE, world.z);
        if (there <= 0.02 || (away > SHADOWS && !frustum.intersectsSphere(ball))) continue;

        const { start, rows, seconds: long, ends } = figures.clips[one.clip];
        const last = ends ? rows - 1 : rows;
        const row = (ends ? clamp(one.time / long, 0, 0.9999) : (one.time / long) % 1) * last;
        const from = Math.floor(row);
        const next = ends ? Math.min(from + 1, rows - 1) : (from + 1) % rows;
        const facing = heading + (ground?.heading ?? 0);
        const glow = citizen.speaks ? 1.5 + Math.sin(one.time * 17) * 0.5 : 1.3;
        view.compose(
          spot.set(world.x, world.y, world.z),
          turn.setFromAxisAngle(UP, facing),
          size.setScalar(citizen.look.size * PEOPLE),
        );
        const part = one.part * one.part * (3 - 2 * one.part);
        const body = kinds[citizen.id % kinds.length]!;
        body[away < NEAR ? "near" : "far"].drawn.push({
          place: [...view.elements],
          body: one.body,
          second: one.second,
          pose: [start + from, start + next, row - from, one.last],
          more: [part, head, there, glow],
          room,
        });
      }
      for (const { many, drawn } of all) many.draw(drawn.slice(0, MOST));
      for (const id of shown.keys()) if (!known.has(id)) shown.delete(id);
    },
    dispose() {
      for (const { many } of all) many.dispose();
    },
  };
}

/** The inhabitants of the city: for each kind of body one draw call for those who are near, and one for the others. */
export function Crowd({ game, skin }: { game: Game; skin: Skin }) {
  const [stage, setStage] = useState<ReturnType<typeof createStage> | null>(null);
  useEffect(() => {
    let left = false;
    let made: ReturnType<typeof createStage> | null = null;
    // The city is complete without them: if the file does not come, nobody walks there.
    void loadFigures(MODEL)
      .then((figures) => {
        if (left) return;
        made = createStage(figures, skin);
        setStage(made);
      })
      .catch(() => {})
      .finally(() => tell("people"));
    return () => {
      left = true;
      made?.dispose();
      setStage(null);
    };
  }, [skin]);
  useFrame(({ camera }, delta) => stage?.draw(game, camera, Math.min(delta, 0.1)));
  return stage?.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />) ?? null;
}
