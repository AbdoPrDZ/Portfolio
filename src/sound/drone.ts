import type { Pose } from "@/sim/drone/flight";
import type { Game } from "@/sim/game";
import { clamp } from "@/sim/space";
import { createVoice, distance, listenerOf, near, side } from "./place";
import { Player } from "./player";

/** How loud they are: beside somebody, and in the ears of a pilot, who hears it all the time. */
const MIX = { own: 0.3, pilot: 0.085, city: 0.34 };
/** At so many metres they have a quarter of their power. Those of the city are larger. */
const HALF = { own: 5, city: 9 };
/** Blades that pass in a second, for each of the four propellers. They are never quite as fast as each other. */
const BLADES = [172, 177, 184, 191];

/**
 * One second of four propellers. All its tones are whole numbers of waves, so its end goes over into its beginning.
 * It is made here and not loaded.
 */
export function rotors(rate: number) {
  const wave = new Float32Array(rate);
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  function tone(hertz: number, loud: number) {
    // A point that goes around a circle is much cheaper than a sine for every sample.
    const step = (2 * Math.PI * hertz) / rate;
    const [cos, sin] = [Math.cos(step), Math.sin(step)];
    const phase = random() * Math.PI * 2;
    let [x, y] = [Math.cos(phase) * loud, Math.sin(phase) * loud];
    for (let i = 0; i < wave.length; i++) {
      wave[i]! += y;
      [x, y] = [x * cos - y * sin, x * sin + y * cos];
    }
  }
  for (const hertz of BLADES) {
    for (let n = 1; n <= 12; n++) tone(hertz * n, (n % 3 === 0 ? 1.3 : 0.8) / n ** 1.15);
    // One blade is never as heavy as the others.
    tone(Math.round(hertz / 3), 0.22);
  }
  // The air that goes through the guards: many tones that do not belong together.
  for (let i = 0; i < 110; i++) tone(Math.round(500 + random() ** 1.6 * 4200), 0.13);
  const loudest = wave.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
  return wave.map((value) => (value / loudest) * 0.9);
}

/** The drone that the visitor flies, and the nearest one of those that work in the city. */
export function createDroneSound(ctx: BaseAudioContext, out: AudioNode) {
  const buffer = ctx.createBuffer(1, 24000, 24000);
  buffer.getChannelData(0).set(rotors(24000));
  // Tones above that hurt.
  const soft = ctx.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 3400;
  soft.connect(out);
  const player = new Player(ctx, soft);
  const own = createVoice(ctx, player, soft, buffer, { soft: 0.08 });
  const city = createVoice(ctx, player, soft, buffer, { from: 0.4, soft: 0.15 });

  return {
    follow(game: Game, at: number) {
      const { drones } = game;
      if (!drones) return;
      const ears = listenerOf(game);
      const isIn = game.where !== null && !drones.flies;
      const behind = isIn ? 0.12 : 1;

      let loudest = { loud: 0, view: null as Pose | null, speed: 0 };
      for (const { flight } of drones.own) {
        const view = flight.view();
        if (view.power === 0) continue;
        const loud = view.power * near(distance(ears.at, view.at), HALF.own);
        const speed = Math.hypot(flight.speed, Math.max(0, flight.climbs) * 2);
        if (loud > loudest.loud) loudest = { loud, view, speed };
      }
      const { view } = loudest;
      own.put(
        loudest.loud * (drones.flies ? MIX.pilot : MIX.own) * behind,
        view && !drones.flies ? side(ears, view.at) : 0,
        at,
      );
      if (view)
        own.pace(clamp(view.power, 0.25, 1) * (0.94 + clamp(loudest.speed / 19, 0, 1.2) * 0.2), at);

      let [most, from, speed] = [0, ears.at, 0];
      for (const one of drones.city) {
        const { at: there, speed: now } = drones.pose(one);
        const loud = near(distance(ears.at, there), HALF.city);
        if (loud > most) [most, from, speed] = [loud, there, now];
      }
      // They are deeper: their propellers are larger.
      city.put(most > 0.012 ? most * MIX.city * behind : 0, side(ears, from), at);
      city.pace(0.66 + speed * 0.008, at);
    },
    dispose() {
      own.end(ctx.currentTime);
      city.end(ctx.currentTime);
    },
  };
}
export type DroneSound = ReturnType<typeof createDroneSound>;
