import { vec } from "@/sim/space";
import { createMixer } from "@/sound/mixer";
import { Player } from "@/sound/player";
import { createSurf } from "@/sound/surf";

/** Where somebody can listen to the sea from. All of them look at it. */
export const BEACH = {
  "on the beach": vec(0, -4, 452),
  "in the water": vec(20, -6, 500),
  "on the sea road": vec(0, 0, 360),
  "at the end of the city": vec(0, 0, 262),
};

/** The sea at one of these places as sound, much faster than anybody could hear it. */
export async function renderSurf(where: keyof typeof BEACH, seconds = 30, rate = 48000) {
  const ctx = new OfflineAudioContext(2, seconds * rate, rate);
  const out = createMixer(ctx).city;
  const surf = createSurf(ctx, new Player(ctx, out), out);
  const ears = { at: BEACH[where], heading: 0 };
  for (let time = 0; time < seconds; time += 1 / 60) surf.follow({ time, calm: false }, ears, time);
  return ctx.startRendering();
}
