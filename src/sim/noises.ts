import type { Vec3 } from "./space.ts";

/** What can be heard once, and not all the time. */
export type NoiseId = "door-opens" | "door-shuts" | "starts" | "stops" | "knock" | "step" | "boom";

/** `strength` goes from 0 to 1. */
export type Noise = { id: NoiseId; at: Vec3; strength: number };

/** So many wait for somebody who listens. Older ones are over. */
const MOST = 24;
const NOTHING: readonly Noise[] = Object.freeze([]);

export type Noises = ReturnType<typeof createNoises>;

/** What made a noise in the last steps. The simulation never knows whether anybody hears it. */
export function createNoises() {
  let waiting: Noise[] = [];
  return {
    make(id: NoiseId, at: Vec3, strength = 1) {
      waiting.push({ id, at: { ...at }, strength });
      if (waiting.length > MOST) waiting.shift();
    },
    /** Everything since the last time. */
    take(): readonly Noise[] {
      // Never the list that is still filled: whoever keeps it would find later noises in it.
      if (!waiting.length) return NOTHING;
      const taken = waiting;
      waiting = [];
      return taken;
    },
  };
}
