"use client";

import { useGLTF } from "@react-three/drei";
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
  type Object3D,
} from "three";
import { air } from "@/scene/sky/air";
import type { Skin } from "@/scene/skins/base";
import { CAR, CAR_SCALE } from "@/sim/car/body";
import type { Car, Cars as AllCars } from "@/sim/car/cars";
import type { Game } from "@/sim/game";
import { clamp, direction, ease, mix, soft } from "@/sim/space";
import { createScreens } from "./screens";
import { STEERING } from "./seats";
import { carShapes, type CarShape } from "./shapes";
import { carGlass, carPaint } from "./surface";

const MODEL = "/assets/models/car.glb";
/** From here on the light version is enough, in metres. */
const NEAR = 24;
/** The body leans when the car speeds up, brakes and turns: radians for each metre per second for each second. */
const LEANS = { pitch: 0.0042, roll: 0.0034 };
/** Radians for each second. A wheel that turns faster seems to turn back on a screen, so its spokes blur instead. */
const SPINS = 20;
/** Metres per second at which the spokes begin to blur, and at which only the blur is left. */
const BLURS = { from: 5, to: 13 };
/** How much light the brake lights give to the street, by day, at night, and at night while nobody brakes. */
const BRAKES = { day: 5, night: 7, waits: 0.9 };
/** A wheel goes so far up and down to stay on the ground, in metres. */
const SPRING = 0.09;

const [turn, more] = [new Quaternion(), new Quaternion()];
const [euler, spot, size] = [new Euler(0, 0, 0, "YXZ"), new Vector3(), new Vector3()];
const [wheel, ground, away, own] = [new Matrix4(), new Matrix4(), new Matrix4(), new Vector4()];

/** Where a car is, with everything that stands in it. Its sizes are those of the file. */
export function carMatrix(
  to: Matrix4,
  view: ReturnType<Car["body"]["view"]>,
  lean = { pitch: 0, roll: 0 },
) {
  const { at, heading, pitch, roll } = view;
  euler.set(-pitch - lean.pitch, heading, -roll - lean.roll);
  return to.compose(
    spot.set(at.x, at.y, at.z),
    turn.setFromEuler(euler),
    size.setScalar(CAR_SCALE),
  );
}

const DOORS = [
  { name: "door-left", of: "left", side: 1 },
  { name: "door-right", of: "right", side: -1 },
] as const;
/** Where the front edge of a door is, in the sizes of the file, and how far it opens: 64 degrees. */
const HINGE = { x: 0.9, z: 0.775, opens: 1.12 };

/** With the eyes of the driver the view is this near to the middle of the car, in metres. */
const INSIDE = 1.9;
const HELD = new Vector3(...STEERING.at);
/** Whoever is this near to an open door can look in, in metres. */
const LOOKS_IN = 16;

const WHEELS = [1, -1].flatMap((side) =>
  [CAR.axles.front, CAR.axles.rear].map((along) => ({
    side,
    isFront: along > 0,
    at: new Vector3(CAR.wheels.side * side, CAR.wheels.radius, along).divideScalar(CAR_SCALE),
    // A wheel of the right side is one of the left side, turned around: with it the front brake looks back.
    brake: (along > 0 === side > 0 ? "brake-front" : "brake-rear") as CarShape,
  })),
);

/** All cars in one draw call, and the glass of their lamps with their shades in another one. */
function createFleet(scene: Object3D, cars: AllCars, skin: Skin) {
  const shapes = carShapes(scene, skin);
  const batchOf = (names: CarShape[], surface: typeof carPaint, instances: number) => {
    const used = names.map((name) => shapes[name]);
    const batch = new BatchedMesh(
      instances,
      used.reduce((sum, shape) => sum + shape.getAttribute("position").count, 0),
      used.reduce((sum, shape) => sum + shape.index!.count, 0),
      surface,
    );
    const ids = Object.fromEntries(
      names.map((name, i) => [name, batch.addGeometry(used[i]!)]),
    ) as Record<CarShape, number>;
    for (const shape of used) shape.dispose();
    batch.frustumCulled = false;
    return { batch, ids };
  };
  const solid = batchOf(
    [
      ...["body", "body-far", "wheel", "wheel-far", "brake-front", "brake-rear"],
      ...["door-left", "door-left-far", "door-right", "door-right-far"],
      ...["core", "cabin", "steering"],
    ] as CarShape[],
    carPaint,
    cars.all.length * 14,
  );
  const glass = batchOf(["glass", "glass-far", "blur", "shade"], carGlass, cars.all.length * 6);
  solid.batch.castShadow = solid.batch.receiveShadow = true;
  glass.batch.receiveShadow = true;

  const fleet = cars.all.map((car, i) => {
    const paint = new Color(skin.car.paints[i % skin.car.paints.length]!);
    const body = solid.batch.addInstance(solid.ids["body-far"]);
    const doors = DOORS.map(({ name }) => {
      const id = solid.batch.addInstance(solid.ids[`${name}-far`]);
      solid.batch.setColorAt(id, own.set(paint.r, paint.g, paint.b, 0));
      return id;
    });
    // While nobody can look into a car it has only something dark in it.
    const [core, cabin, steering] = (["core", "cabin", "steering"] as const).map((name) => {
      const id = solid.batch.addInstance(solid.ids[name]);
      solid.batch.setColorAt(id, own.set(1, 1, 1, 0));
      solid.batch.setVisibleAt(id, false);
      return id;
    }) as [number, number, number];
    const windows = glass.batch.addInstance(glass.ids["glass-far"]);
    solid.batch.setColorAt(body, own.set(paint.r, paint.g, paint.b, 0));
    glass.batch.setColorAt(windows, own.set(1, 1, 1, 0));
    const wheels = WHEELS.map(() => {
      const id = solid.batch.addInstance(solid.ids["wheel-far"]);
      solid.batch.setColorAt(id, own.set(1, 1, 1, 0));
      return id;
    });
    const brakesOf = WHEELS.map(({ brake }) => {
      const id = solid.batch.addInstance(solid.ids[brake]);
      solid.batch.setColorAt(id, own.set(1, 1, 1, 0));
      solid.batch.setVisibleAt(id, false);
      return id;
    });
    const blurs = WHEELS.map(() => {
      const id = glass.batch.addInstance(glass.ids.blur);
      glass.batch.setColorAt(id, own.set(1, 1, 1, 0));
      glass.batch.setVisibleAt(id, false);
      return id;
    });
    const shade = glass.batch.addInstance(glass.ids.shade);
    glass.batch.setColorAt(shade, own.set(1, 1, 1, 1));
    return {
      car,
      paint,
      body,
      doors,
      core,
      cabin,
      steering,
      windows,
      wheels,
      brakesOf,
      blurs,
      shade,
      matrix: new Matrix4(),
      isNear: false,
      /** Somebody sees what is in it. */
      isOpen: false,
      brakes: -1,
      blur: 0,
      rolled: 0,
      /** How far its wheels have turned on the screen. */
      spun: 0,
      speed: 0,
      lean: { pitch: 0, roll: 0 },
      /** Where it was in the last picture: a car that stands costs nothing. */
      last: "",
    };
  });
  type One = (typeof fleet)[number];

  function setShapes(one: One, isNear: boolean) {
    const { body, doors, core, cabin, steering, windows, wheels, brakesOf } = one;
    const far = isNear ? "" : "-far";
    solid.batch.setGeometryIdAt(body, solid.ids[`body${far}`]);
    for (const [i, { name }] of DOORS.entries())
      solid.batch.setGeometryIdAt(doors[i]!, solid.ids[`${name}${far}`]);
    glass.batch.setGeometryIdAt(windows, glass.ids[`glass${far}`]);
    for (const id of wheels) solid.batch.setGeometryIdAt(id, solid.ids[`wheel${far}`]);
    for (const id of brakesOf) solid.batch.setVisibleAt(id, isNear);
    solid.batch.setVisibleAt(core, isNear && !one.isOpen);
    for (const id of [cabin, steering]) solid.batch.setVisibleAt(id, isNear && one.isOpen);
  }
  solid.batch.onBeforeShadow = (...pass) => {
    // Nobody sees in a shadow how many corners a car has.
    for (const one of fleet) if (one.isNear) setShapes(one, false);
    BatchedMesh.prototype.onBeforeShadow.apply(solid.batch, pass);
    for (const one of fleet) if (one.isNear) setShapes(one, true);
  };

  function leaning(one: One, speed: number, yaw: number, seconds: number) {
    const push = seconds > 0 ? clamp((speed - one.speed) / seconds, -14, 12) : 0;
    const side = speed * yaw;
    one.speed = speed;
    one.lean.pitch = mix(one.lean.pitch, push * LEANS.pitch, ease(6, seconds));
    // In a bend to the left the right side goes down.
    one.lean.roll = mix(one.lean.roll, -clamp(side, -9, 9) * LEANS.roll, ease(6, seconds));
  }

  function blurring(one: One) {
    const speed = one.car.body.isLocked ? 0 : Math.abs(one.speed);
    const share = clamp((speed - BLURS.from) / (BLURS.to - BLURS.from), 0, 1);
    if (Math.abs(share - one.blur) < 0.02 && share % 1 !== 0) return;
    if (share === one.blur) return;
    one.blur = share;
    for (const id of one.blurs) {
      glass.batch.setVisibleAt(id, share > 0);
      glass.batch.setColorAt(id, own.set(1, 1, 1, share));
    }
  }

  const screens = createScreens(skin);
  /** The visitor sat in a car in the last picture. */
  let drove = false;
  return {
    solid: solid.batch,
    glass: glass.batch,
    screens: screens.group,
    frame(game: Game, eye: Vector3, seconds: number) {
      const { mine } = cars;
      for (const one of fleet) {
        const { body } = one.car;
        const isMine = one.car === mine;
        const view = body.view(isMine ? game.between : 1);
        const far = eye.distanceTo(spot.set(view.at.x, view.at.y, view.at.z));
        const isNear = isMine || far < NEAR;
        const open = DOORS.map(({ of }) => {
          const { before, now } = one.car.doors[of];
          return mix(before, now, game.between);
        });
        const isOpen =
          (isMine && far < INSIDE) || (far < LOOKS_IN && open.some((much) => much > 0));
        if (isNear !== one.isNear || isOpen !== one.isOpen) {
          Object.assign(one, { isNear, isOpen });
          setShapes(one, isNear);
        }
        const night = air.uniforms.uNight.value;
        const brakes = isMine && body.braking ? 1 : night * 0.32;
        if (Math.abs(brakes - one.brakes) > 0.02) {
          one.brakes = brakes;
          const { r, g, b } = one.paint;
          solid.batch.setColorAt(one.body, own.set(r, g, b, brakes));
        }
        leaning(one, isMine ? body.speed : 0, body.yaw, seconds);
        blurring(one);
        one.spun += clamp(view.rolled - one.rolled, -SPINS * seconds, SPINS * seconds);
        one.rolled = view.rolled;
        const { pitch, roll } = one.lean;
        const now = `${open} ${view.at.x} ${view.at.z} ${view.heading} ${view.steer.toFixed(4)} ${pitch.toFixed(5)} ${roll.toFixed(5)}`;
        if (now === one.last) continue;
        one.last = now;
        carMatrix(one.matrix, view, one.lean);
        solid.batch.setMatrixAt(one.body, one.matrix);
        glass.batch.setMatrixAt(one.windows, one.matrix);
        for (const id of [one.core, one.cabin]) solid.batch.setMatrixAt(id, one.matrix);
        for (const [i, { side }] of DOORS.entries()) {
          // Around its front edge, softly at both ends.
          const angle = -side * HINGE.opens * soft(open[i]!);
          euler.set(0, angle, 0);
          wheel.compose(
            spot.set(HINGE.x * side, 0, HINGE.z),
            more.setFromEuler(euler),
            size.setScalar(1),
          );
          wheel.multiply(away.makeTranslation(-HINGE.x * side, 0, -HINGE.z));
          solid.batch.setMatrixAt(one.doors[i]!, wheel.premultiply(one.matrix));
        }
        // It leans to the driver, and turns around its own middle.
        euler.set(STEERING.leans, 0, 0);
        wheel.compose(HELD, more.setFromEuler(euler), size.setScalar(1));
        wheel.multiply(away.makeRotationZ(-view.steer * STEERING.turns));
        solid.batch.setMatrixAt(one.steering, wheel.premultiply(one.matrix));
        // The wheels stay on the ground while the body leans.
        carMatrix(ground, view);
        glass.batch.setMatrixAt(one.shade, ground);
        for (const [i, { side, isFront, at }] of WHEELS.entries()) {
          const under = spot.copy(at).applyMatrix4(ground);
          const high = game.world.land?.height(under.x, under.z) ?? view.at.y;
          const lift = clamp(high + CAR.wheels.radius - under.y, -SPRING, SPRING) / CAR_SCALE;
          const turns = (isFront ? view.steer : 0) + (side < 0 ? Math.PI : 0);
          const put = (batch: BatchedMesh, id: number, spun: number) => {
            euler.set(spun * side, turns, 0);
            wheel.compose(spot.copy(at), more.setFromEuler(euler), size.setScalar(1));
            wheel.elements[13] += lift;
            batch.setMatrixAt(id, wheel.premultiply(ground));
          };
          put(solid.batch, one.wheels[i]!, one.spun);
          put(solid.batch, one.brakesOf[i]!, 0);
          put(glass.batch, one.blurs[i]!, 0);
        }
      }
      const driven = mine && fleet.find(({ car }) => car === mine);
      screens.frame(game, driven?.isOpen ? driven.matrix : null, seconds);
      // The headlights of the car that the visitor drives light up everything before it.
      const { uBeam, uBeamAt, uBeamTo, uBeamSide, uTail, uTailAt } = air.uniforms;
      uBeam.value = mine ? air.uniforms.uNight.value : 0;
      // On foot this light belongs to the legs of the visitor.
      if (!mine && drove) uTail.value.z = 0;
      drove = mine !== null;
      if (mine) {
        const { at, heading, pitch } = mine.body.view(game.between);
        const [ahead, left] = [direction(heading), direction(heading + Math.PI / 2)];
        const { side, up, front } = CAR.lamps;
        uBeamAt.value.set(at.x + ahead.x * front, at.y + up, at.z + ahead.z * front);
        uBeamTo.value.set(ahead.x, Math.sin(pitch), ahead.z).normalize();
        uBeamSide.value.set(left.x * side, 0, left.z * side);
        uTailAt.value.set(at.x + ahead.x * CAR.rear, at.y, at.z + ahead.z * CAR.rear);
        const night = uBeam.value;
        const brakes = mine.body.braking
          ? mix(BRAKES.day, BRAKES.night, night)
          : night * BRAKES.waits;
        uTail.value.x = mix(uTail.value.x, brakes, ease(18, seconds));
        uTail.value.z = 1;
      }
    },
    dispose() {
      solid.batch.dispose();
      glass.batch.dispose();
      screens.dispose();
      air.uniforms.uBeam.value = air.uniforms.uTail.value.z = 0;
    },
  };
}

/** The cars of the city: those that wait, and the one in which the visitor sits. */
export function Cars({ game, skin }: { game: Game; skin: Skin }) {
  const { scene } = useGLTF(MODEL, false, false);
  const { cars } = game;
  const fleet = useMemo(() => cars && createFleet(scene, cars, skin), [scene, cars, skin]);
  useEffect(() => () => fleet?.dispose(), [fleet]);
  useFrame(({ camera }, delta) => fleet?.frame(game, camera.position, Math.min(delta, 0.1)));
  if (!fleet) return null;
  return (
    <>
      <primitive object={fleet.solid} />
      <primitive object={fleet.glass} />
      <primitive object={fleet.screens} />
    </>
  );
}

useGLTF.preload(MODEL, false, false);
