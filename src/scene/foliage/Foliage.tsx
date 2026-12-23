"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BatchedMesh, Color, Matrix4, Quaternion, Vector3 } from "three";
import type { Place, StreetObject, StreetRole } from "@/city/kit/land";
import { isCalm } from "@/scene/motion";
import { stands } from "@/scene/sky/stands";
import type { Skin } from "@/scene/skins/base";
import { ORDER } from "@/scene/surfaces";
import type { Twig } from "./atlas";
import { HEDGE, PLANTS, VERSIONS, type Plant, type Version } from "./shapes";
import { plantSurface, wind } from "./surface";

/** In metres from the camera, for a tree of the usual size: from here on it is drawn with fewer twigs. */
const CHANGES = { middle: 27, far: 85 };
/** The versions are chosen again when the camera has moved so far. */
const STEP = 2;

/** What each kind of tree in the data is. A second number, from its place, chooses between two of the same kind. */
const TREES = ["oak", "beech", "fir"] as const;

const GROWS: readonly StreetRole[] = ["tree", "bush", "grass", "hedge"];
/** Whether something grows. Everything else is made or lies there. */
export const grows = (role: StreetRole) => GROWS.includes(role);

/** Always the same number for the same place, from 0 to 1. */
const chance = ({ x, z }: { x: number; z: number }, more: number) => {
  const mixed = Math.sin(x * 12.9898 + z * 78.233 + more * 37.719) * 43758.5453;
  return mixed - Math.floor(mixed);
};

function plantOf({ role, kind = 0, at }: StreetObject): { plant: Plant; twig: Twig | "grass" } {
  const second = chance(at, 1) < 0.5 ? 0 : 1;
  if (role === "hedge") return { plant: "hedge", twig: "laurel" };
  if (role === "grass") return { plant: `grass-${second}`, twig: "grass" };
  if (role === "bush") return { plant: `laurel-${second}`, twig: "laurel" };
  const twig = TREES[kind % TREES.length]!;
  return { plant: `${twig}-${second}`, twig };
}

const UP = new Vector3(0, 1, 0);

function matrixOf({ role, at, heading, lean, size = 1 }: StreetObject) {
  const turn = new Quaternion().setFromAxisAngle(
    UP,
    role === "tree" ? chance(at, 2) * Math.PI * 2 : heading,
  );
  if (lean) turn.premultiply(new Quaternion().setFromUnitVectors(UP, new Vector3().copy(lean)));
  const wide = 0.94 + chance(at, 3) * 0.12;
  const scale =
    role === "hedge"
      ? new Vector3(size / HEDGE, 1, 1)
      : new Vector3(size * wide, size, size * wide);
  return new Matrix4().compose(new Vector3().copy(at), turn, scale);
}

/**
 * Everything that grows in the city, in one draw call. All plants share one picture and one store of shapes, and
 * the graphics card gets a list of what to draw: only what is in view, and each plant in the version for its
 * distance.
 */
function createFoliage(objects: StreetObject[], { land }: Skin) {
  const shapes = Object.entries(PLANTS).map(([name, make]) => ({
    name: name as Plant,
    versions: VERSIONS.map((version) => ({ version, shape: make(version) })),
  }));
  const all = shapes.flatMap(({ versions }) => versions.map(({ shape }) => shape));
  const sum = (of: (shape: (typeof all)[number]) => number) =>
    all.reduce((total, shape) => total + of(shape), 0);
  const surface = plantSurface("outside");
  const batch = new BatchedMesh(
    objects.length,
    sum((shape) => shape.getAttribute("position").count),
    sum((shape) => shape.index!.count),
    surface,
  );
  const ids = {} as Record<Plant, Record<Version, number>>;
  for (const { name, versions } of shapes) {
    ids[name] = {} as Record<Version, number>;
    for (const { version, shape } of versions) {
      ids[name][version] = batch.addGeometry(shape);
      shape.dispose();
    }
  }
  const plants = objects.map((object) => {
    const { plant, twig } = plantOf(object);
    const id = batch.addInstance(ids[plant].far);
    batch.setMatrixAt(id, matrixOf(object));
    const [one, other] = land.plants[twig].map((colour) => new Color(colour));
    batch.setColorAt(id, one!.lerp(other!, chance(object.at, 4)));
    const size = { tree: object.size ?? 1, grass: 0.5 }[object.role as string] ?? 0.8;
    return { id, plant, at: object.at, size, version: "far" as Version };
  });
  // Together they are everywhere. Each one by itself is left out when nobody sees it.
  batch.frustumCulled = false;
  batch.castShadow = batch.receiveShadow = true;
  batch.renderOrder = ORDER.street;
  stands(batch, true);
  // For the shadows near the visitor each plant is another shape for a moment.
  batch.onBeforeShadow = (...pass) => {
    for (const { id, plant } of plants) batch.setGeometryIdAt(id, ids[plant].shade);
    BatchedMesh.prototype.onBeforeShadow.apply(batch, pass);
    for (const { id, plant, version } of plants) batch.setGeometryIdAt(id, ids[plant][version]);
  };

  const last = new Vector3(Infinity, 0, 0);
  return {
    batch,
    frame(eye: Vector3, seconds: number) {
      if (isCalm()) wind.uWind.value = 0;
      else {
        wind.uWind.value = 1;
        wind.uTime.value += seconds;
      }
      if (last.distanceTo(eye) < STEP) return;
      last.copy(eye);
      for (const plant of plants) {
        const far = Math.hypot(plant.at.x - eye.x, plant.at.y - eye.y, plant.at.z - eye.z);
        const seems = far / plant.size;
        const version = seems < CHANGES.middle ? "near" : seems < CHANGES.far ? "middle" : "far";
        if (version === plant.version) continue;
        plant.version = version;
        batch.setGeometryIdAt(plant.id, ids[plant.plant][version]);
      }
    },
    dispose() {
      batch.dispose();
      surface.dispose();
    },
  };
}

export function Foliage({ places, skin }: { places: Place[]; skin: Skin }) {
  const foliage = useMemo(
    () =>
      createFoliage(
        places.flatMap(({ objects }) => objects.filter(({ role }) => grows(role))),
        skin,
      ),
    [places, skin],
  );
  useEffect(() => () => foliage.dispose(), [foliage]);
  useFrame(({ camera }, seconds) => foliage.frame(camera.position, Math.min(seconds, 0.1)));
  return <primitive object={foliage.batch} />;
}
