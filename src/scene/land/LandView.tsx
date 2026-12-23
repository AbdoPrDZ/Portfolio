"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo } from "react";
import type { Block, Place, StreetObject } from "@/city/kit/land";
import { add, vec } from "@/sim/space";
import { signSheet } from "@/scene/building/signs";
import { paintedBoxes } from "@/scene/paint";
import type { Skin } from "@/scene/skins/base";
import type { Mesh } from "three";
import { stands } from "@/scene/sky/stands";
import { distantSurface, groundSurface, ORDER, signSurface, surfacesOf } from "@/scene/surfaces";
import { Foliage, grows } from "@/scene/foliage/Foliage";
import { grassTexture, meadowGeometries, pavingGeometry, stoneTexture } from "./ground";
import { objectsGeometry } from "./objects";

const MODELS = "/assets/models/objects.glb";
const CITY = { at: vec(), heading: 0 };
/** From here on the things of a street are drawn in their light version, in metres. */
const FAR = 45;

function useFreed<T extends Record<string, { dispose(): void }>>(things: T) {
  useEffect(
    () => () => {
      for (const thing of Object.values(things)) thing.dispose();
    },
    [things],
  );
  return things;
}

function surfaces() {
  const [stones, grass] = [stoneTexture(), grassTexture()];
  return { stones, grass, stone: groundSurface(stones), green: groundSurface(grass) };
}

/** All ground of the city: what is paved in one draw call, and what is green in some parts. */
function Ground({ places, skin }: { places: Place[]; skin: Skin }) {
  const made = useFreed(
    useMemo(() => {
      const paving = places.flatMap((place) => place.paving);
      return {
        paved: pavingGeometry(
          paving.filter(({ of }) => of !== "bed"),
          skin,
        ),
        beds: pavingGeometry(
          paving.filter(({ of }) => of === "bed"),
          skin,
        ),
        ...surfaces(),
      };
    }, [places, skin]),
  );
  const meadow = useMemo(() => meadowGeometries(skin), [skin]);
  useEffect(
    () => () => {
      for (const part of meadow) part.dispose();
    },
    [meadow],
  );
  return (
    <>
      <mesh geometry={made.paved} material={made.stone} receiveShadow renderOrder={ORDER.paved} />
      {[...meadow, made.beds].map((geometry, i) => (
        <mesh
          key={i}
          ref={castsFar}
          geometry={geometry}
          material={made.green}
          receiveShadow
          renderOrder={ORDER.meadow}
        />
      ))}
    </>
  );
}

/** Everything that stands in a street or on a square: one draw call, and one for the shadows. */
function Objects({ objects, skin }: { objects: StreetObject[]; skin: Skin }) {
  const { scene } = useGLTF(MODELS, false, false);
  const { shape, look, box } = useMemo(
    () => objectsGeometry(objects, scene, skin),
    [objects, scene, skin],
  );
  useEffect(() => () => shape.dispose(), [shape]);
  useFrame(({ camera }) => look(box.distanceToPoint(camera.position) > FAR));
  return (
    <mesh
      ref={castsFar}
      geometry={shape}
      material={surfacesOf(skin).airy}
      renderOrder={ORDER.street}
      castShadow
      receiveShadow
    />
  );
}

/** Throws a shadow on the whole city, and not only near the visitor. */
function castsFar(mesh: Mesh | null) {
  if (mesh) stands(mesh, true);
}

function StreetSigns({ places, skin }: { places: Place[]; skin: Skin }) {
  const sheet = useFreed(
    useMemo(
      () =>
        signSheet(
          places.flatMap(({ signs }) => signs.map((sign) => ({ sign, ground: CITY }))),
          skin,
        ),
      [places, skin],
    ),
  );
  const surface = useFreed(
    useMemo(() => ({ sign: signSurface(sheet.texture, "outside") }), [sheet]),
  );
  return <mesh geometry={sheet.geometry} material={surface.sign} />;
}

/** Plain buildings far away, in the mist. They throw no shadow that anybody could see. */
function Skyline({ blocks, skin }: { blocks: Block[]; skin: Skin }) {
  const { shape, surface } = useFreed(
    useMemo(() => {
      const boxes = blocks.map(({ at, size, heading, tone }) => ({
        at: add(at, vec(0, size.y / 2)),
        size,
        heading,
        colour: skin.land.skyline[tone]!,
      }));
      return { shape: paintedBoxes(boxes), surface: distantSurface() };
    }, [blocks, skin]),
  );
  return <mesh geometry={shape} material={surface} renderOrder={ORDER.distant} />;
}

/** The ground of the city, its streets and squares, and everything that stands on them. */
export function LandView({ places, skin }: { places: Place[]; skin: Skin }) {
  return (
    <>
      <Ground places={places} skin={skin} />
      <StreetSigns places={places} skin={skin} />
      {places.map(({ id, blocks }) => blocks && <Skyline key={id} blocks={blocks} skin={skin} />)}
      <Suspense>
        {places.map(({ id, objects }) => {
          const stands = objects.filter(({ role }) => !grows(role));
          return stands.length ? <Objects key={id} objects={stands} skin={skin} /> : null;
        })}
      </Suspense>
      <Foliage places={places} skin={skin} />
    </>
  );
}

useGLTF.preload(MODELS, false, false);
