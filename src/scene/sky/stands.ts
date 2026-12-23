import { useEffect, type RefObject } from "react";
import type { Object3D } from "three";
import { air } from "./air";

/** Everything that throws a far shadow is on this layer. */
export const CASTS = 1;
/** Everything that never moves is on this one, so its fine shadows can be kept. */
export const STANDS = 2;

/** Says that something never moves. `isFar` also throws a shadow on the whole city, not only near the visitor. */
export function stands(thing: Object3D, isFar: boolean) {
  thing.layers.enable(STANDS);
  if (isFar) thing.layers.enable(CASTS);
  air[isFar ? "changed" : "stands"] = true;
}

/** The same for something that comes and goes, or gets another shape. */
export function useStands(thing: RefObject<Object3D | null>, shape: unknown, isFar = false) {
  useEffect(() => {
    if (thing.current) stands(thing.current, isFar);
    return () => {
      air.stands = true;
    };
  }, [thing, shape, isFar]);
}
