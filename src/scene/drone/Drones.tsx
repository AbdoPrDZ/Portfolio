"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  BatchedMesh,
  Color,
  Euler,
  Matrix4,
  Quaternion,
  Vector3,
  Vector4,
  type Material,
} from "three";
import { STAND } from "@/city/kit/airways";
import { carGlass, carPaint } from "@/scene/car/surface";
import { worn } from "@/scene/player/pilot";
import { air } from "@/scene/sky/air";
import type { Skin } from "@/scene/skins/base";
import type { Drones as AllDrones } from "@/sim/drone/drones";
import type { Pose } from "@/sim/drone/flight";
import type { Game } from "@/sim/game";
import { PEOPLE } from "@/sim/people";
import { headingTo } from "@/sim/space";
import { CLEAR, droneShapes, HUBS, SOLID } from "./shapes";
import { createCityTrails, createOwnTrail } from "./trails";

/** Those of the city carry parcels, so they are larger than the one that a visitor flies. */
const LARGE = 1.8;
/** From here on the light version is enough, in metres for each metre of its size, and from there on it is a dot. */
const NEAR = 24;
const GONE = 230;
/** Radians for each second of a propeller. On a screen a faster one seems to stand still, so it becomes a veil. */
const SPINS = 34;
/** How much of that veil is seen at full power. */
const VEIL = 0.85;
/** Its red light, by day and at night. */
const TAIL = { day: 0.5, night: 1.1 };

const [turn, spot, size] = [new Quaternion(), new Vector3(), new Vector3()];
const [euler, own, tint] = [new Euler(0, 0, 0, "YXZ"), new Vector4(), new Color()];
const [part, local] = [new Matrix4(), new Matrix4()];

function put(to: Matrix4, { at, heading, pitch, roll }: Omit<Pose, "power">, scale: number) {
  euler.set(-pitch, heading, -roll);
  return to.compose(spot.set(at.x, at.y, at.z), turn.setFromEuler(euler), size.setScalar(scale));
}

/** All drones, their tables and what a pilot wears: one draw call, and one more for what turns too fast to be seen. */
function createSwarm(drones: AllDrones, skin: Skin) {
  const shapes = droneShapes(skin);
  function batchOf<Name extends keyof typeof shapes>(
    names: readonly Name[],
    surface: Material,
    instances: number,
  ) {
    const used = names.map((name) => shapes[name]);
    const batch = new BatchedMesh(
      instances,
      used.reduce((sum, shape) => sum + shape.getAttribute("position").count, 0),
      used.reduce((sum, shape) => sum + shape.index!.count, 0),
      surface,
    );
    const ids = Object.fromEntries(
      names.map((name, i) => [name, batch.addGeometry(used[i]!)]),
    ) as Record<Name, number>;
    for (const shape of used) shape.dispose();
    batch.frustumCulled = false;
    return { batch, ids };
  }
  const count = { own: drones.own.length, city: drones.city.length };
  const solid = batchOf(SOLID, carPaint, count.own * 9 + count.city * 2);
  const glass = batchOf(CLEAR, carGlass, count.own + count.city);
  solid.batch.castShadow = solid.batch.receiveShadow = true;
  glass.batch.receiveShadow = true;

  function instance(name: (typeof SOLID)[number], colour: string, tail = 0) {
    const id = solid.batch.addInstance(solid.ids[name]);
    tint.set(colour);
    solid.batch.setColorAt(id, own.set(tint.r, tint.g, tint.b, tail));
    return id;
  }
  function veil() {
    const id = glass.batch.addInstance(glass.ids.whirl);
    glass.batch.setColorAt(id, own.set(1, 1, 1, 0));
    return id;
  }

  const waiting = drones.own.map((drone) => {
    const { home, stand, flight } = drone;
    const body = instance("drone-far", skin.drone.own, TAIL.day);
    const [pad, desk] = [instance("pad", "#ffffff"), instance("stand", "#ffffff")];
    const [goggles, remote] = [
      instance("goggles", skin.drone.own),
      instance("remote", skin.drone.own),
    ];
    const level = { pitch: 0, roll: 0 };
    const ground = { ...home.at, y: stand.y };
    solid.batch.setMatrixAt(pad, put(part, { at: ground, heading: home.heading, ...level }, 1));
    const table = put(
      new Matrix4(),
      { at: stand, heading: headingTo(home.at, stand), ...level },
      1,
    );
    solid.batch.setMatrixAt(desk, table);
    // On the stand: the goggles look at whoever comes, and the remote lies beside them.
    const lies = {
      goggles: new Matrix4()
        .makeTranslation(0.09, STAND.high + 0.071, 0.045)
        .scale(size.setScalar(PEOPLE))
        .premultiply(table),
      remote: new Matrix4()
        .makeRotationX(Math.PI / 2)
        .scale(size.setScalar(PEOPLE))
        .setPosition(-0.14, STAND.high + 0.032, 0)
        .premultiply(table),
    };
    solid.batch.setMatrixAt(goggles, lies.goggles);
    solid.batch.setMatrixAt(remote, lies.remote);
    return {
      drone,
      flight,
      body,
      goggles,
      remote,
      lies,
      veil: veil(),
      blades: HUBS.map(() => instance("blades", "#ffffff")),
      matrix: new Matrix4(),
      isNear: false,
      isWorn: false,
      spun: 0,
      last: "",
    };
  });
  const working = drones.city.map((drone, i) => {
    const colour = skin.drone.city[i % skin.drone.city.length]!;
    return {
      drone,
      body: instance("drone-far", colour, TAIL.day),
      parcel: drone.hasCargo ? instance("parcel", "#ffffff") : null,
      veil: veil(),
      matrix: new Matrix4(),
      isNear: false,
    };
  });
  let night = -1;

  function shine(id: number, colour: string, tail: number) {
    tint.set(colour);
    solid.batch.setColorAt(id, own.set(tint.r, tint.g, tint.b, tail));
  }
  function veiled(id: number, power: number) {
    glass.batch.setVisibleAt(id, power > 0.02);
    glass.batch.setColorAt(id, own.set(1, 1, 1, power * VEIL));
  }

  return {
    solid: solid.batch,
    glass: glass.batch,
    frame(game: Game, eye: Vector3, seconds: number) {
      const { mine, flies } = drones;
      const dark = air.uniforms.uNight.value;
      if (Math.abs(dark - night) > 0.02) {
        night = dark;
        const tail = TAIL.day + (TAIL.night - TAIL.day) * dark;
        for (const { body } of waiting) shine(body, skin.drone.own, tail);
        for (const [i, { body }] of working.entries())
          shine(body, skin.drone.city[i % skin.drone.city.length]!, tail);
      }
      for (const one of waiting) {
        const { drone, flight } = one;
        const isMine = drone === mine;
        const isWorn = isMine && worn.hasGoggles;
        if (isWorn || one.isWorn) {
          solid.batch.setMatrixAt(one.goggles, isWorn ? worn.goggles : one.lies.goggles);
          solid.batch.setMatrixAt(
            one.remote,
            isMine && worn.hasRemote ? worn.remote : one.lies.remote,
          );
          one.isWorn = isWorn;
        }
        const view = flight.view(game.between);
        const far = eye.distanceTo(spot.set(view.at.x, view.at.y, view.at.z));
        const isNear = far < NEAR;
        // Its own camera never sees it.
        const isHidden = isMine && flies && game.camera.lens;
        const now = `${isNear} ${isHidden} ${view.at.x} ${view.at.y} ${view.at.z} ${view.heading} ${view.pitch} ${view.roll} ${view.power}`;
        if (now === one.last) continue;
        one.last = now;
        if (isNear !== one.isNear)
          solid.batch.setGeometryIdAt(one.body, solid.ids[isNear ? "drone" : "drone-far"]);
        one.isNear = isNear;
        put(one.matrix, view, 1);
        solid.batch.setVisibleAt(one.body, !isHidden);
        solid.batch.setMatrixAt(one.body, one.matrix);
        glass.batch.setMatrixAt(one.veil, one.matrix);
        veiled(one.veil, isHidden ? 0 : view.power);
        one.spun += view.power * SPINS * seconds;
        for (const [i, { x, y, z, way }] of HUBS.entries()) {
          const id = one.blades[i]!;
          solid.batch.setVisibleAt(id, isNear && !isHidden && view.power < 0.8);
          local.makeRotationY(one.spun * way + i).setPosition(x, y, z);
          solid.batch.setMatrixAt(id, part.multiplyMatrices(one.matrix, local));
        }
      }
      for (const one of working) {
        const pose = drones.pose(one.drone, game.between);
        const far = eye.distanceTo(spot.set(pose.at.x, pose.at.y, pose.at.z));
        const [isNear, isGone] = [far < NEAR * LARGE, far > GONE];
        if (isNear !== one.isNear) {
          one.isNear = isNear;
          solid.batch.setGeometryIdAt(one.body, solid.ids[isNear ? "drone" : "drone-far"]);
        }
        solid.batch.setVisibleAt(one.body, !isGone);
        if (one.parcel !== null) solid.batch.setVisibleAt(one.parcel, !isGone);
        veiled(one.veil, isGone ? 0 : 1);
        if (isGone) continue;
        put(one.matrix, pose, LARGE);
        solid.batch.setMatrixAt(one.body, one.matrix);
        if (one.parcel !== null) solid.batch.setMatrixAt(one.parcel, one.matrix);
        glass.batch.setMatrixAt(one.veil, one.matrix);
      }
    },
    dispose() {
      solid.batch.dispose();
      glass.batch.dispose();
    },
  };
}

/** The drones over the city, those that wait for a pilot, and the light behind them. */
export function Drones({ game, skin }: { game: Game; skin: Skin }) {
  const { drones } = game;
  const swarm = useMemo(() => drones && createSwarm(drones, skin), [drones, skin]);
  const trails = useMemo(
    () => drones && { city: createCityTrails(drones.city), own: createOwnTrail() },
    [drones],
  );
  useEffect(() => () => swarm?.dispose(), [swarm]);
  useEffect(
    () => () => {
      trails?.city.dispose();
      trails?.own.dispose();
    },
    [trails],
  );
  useFrame(({ camera }, delta) => {
    const seconds = Math.min(delta, 0.1);
    swarm?.frame(game, camera.position, seconds);
    if (!drones) return;
    trails?.city.frame(drones, game.between);
    trails?.own.frame(game, drones, seconds);
  });
  if (!swarm || !trails) return null;
  return (
    <>
      <primitive object={swarm.solid} />
      <primitive object={swarm.glass} />
      <primitive object={trails.city.mesh} />
      <primitive object={trails.own.mesh} />
    </>
  );
}
