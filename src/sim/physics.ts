import RAPIER from "@dimforge/rapier3d-compat";

let loading: Promise<typeof RAPIER> | undefined;

/** Loads the physics engine once. Everything in it can be used only after this. */
export function loadPhysics(): Promise<typeof RAPIER> {
  loading ??= RAPIER.init().then(() => RAPIER);
  return loading;
}
