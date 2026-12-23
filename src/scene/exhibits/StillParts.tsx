"use client";

import { useEffect, useMemo, useRef } from "react";
import type { Mesh } from "three";
import type { ExhibitPlace } from "@/sim/interaction/exhibits";
import { placed, shapesGeometry } from "@/scene/paint";
import type { Skin } from "@/scene/skins/base";
import { useStands } from "@/scene/sky/stands";
import { surfacesOf } from "@/scene/surfaces";
import { stillOf } from "./still";

/** The slabs, stands and tracks of some exhibits: one draw call, and one for their shadow. */
export function StillParts({ exhibits, skin }: { exhibits: ExhibitPlace[]; skin: Skin }) {
  const geometry = useMemo(
    () =>
      shapesGeometry(
        exhibits.flatMap((exhibit) => placed(stillOf(exhibit, skin), exhibit.at, exhibit.heading)),
      ),
    [exhibits, skin],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  const mesh = useRef<Mesh>(null);
  useStands(mesh, geometry);
  if (!exhibits.length) return null;
  const surface = surfacesOf(skin).satin;
  return <mesh ref={mesh} geometry={geometry} material={surface} castShadow receiveShadow />;
}
