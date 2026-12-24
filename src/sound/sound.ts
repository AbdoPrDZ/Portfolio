import { readSounds } from "@/lib/audio/bank";
import type { Game } from "@/sim/game";
import { clamp, groundDistance } from "@/sim/space";
import type { Volume } from "@/store/settings";
import { createCarSound, hearCar, type CarSound } from "./car";
import { createCityNoises, type CityNoises } from "./city";
import { createDroneSound, type DroneSound } from "./drone";
import { createMixer } from "./mixer";

/** While a robot speaks, everything else is so much quieter. */
const LISTENS = { car: 0.55, city: 0.4 };
/** Half of a slider is half as loud for the ears, and not for the loudspeaker. */
const loudness = (volume: number) => volume * volume;
/** In metres: so far away a door or a knock is half as loud. */
const HALF = 7;
/** Seconds that a change is planned before it is heard, so it is never late. */
const AHEAD = 0.02;

export type SoundState = "waits" | "loads" | "plays" | "quiet";
export type CitySound = ReturnType<typeof createSound>;

/**
 * All sounds of the city. Browsers let a page play something only after its visitor did something, so nothing is
 * loaded or built before that.
 */
export function createSound() {
  let on = true;
  let state: SoundState = "waits";
  let ctx: AudioContext | null = null;
  let mixer: ReturnType<typeof createMixer> | null = null;
  let car: CarSound | null = null;
  let city: CityNoises | null = null;
  let drones: DroneSound | null = null;
  let gone = false;

  async function load(from: string) {
    const answer = await fetch(from);
    if (!answer.ok) throw new Error(`${from}: ${answer.status}`);
    return readSounds(await answer.arrayBuffer());
  }

  async function build(sounds: AudioContext) {
    state = "loads";
    mixer = createMixer(sounds);
    const around = await load("/assets/sounds/city.bin");
    if (gone) return;
    city = createCityNoises(sounds, mixer.city, around);
    drones = createDroneSound(sounds, mixer.drones);
    state = "plays";
    const own = await load("/assets/sounds/car.bin");
    if (!gone) car = createCarSound(sounds, mixer.car, own);
  }

  /** The sound card rests while there is nothing to hear. */
  function rest() {
    if (!ctx || gone) return;
    if (on && !document.hidden) void ctx.resume();
    else void ctx.suspend();
  }

  return {
    get state(): SoundState {
      return state === "plays" && (!on || ctx?.state !== "running") ? "quiet" : state;
    },
    /** The visitor pressed or touched something: from now on the page may play. */
    wake() {
      if (!on || gone) return;
      if (!ctx) {
        ctx = new AudioContext({ latencyHint: "interactive" });
        build(ctx).catch((error: unknown) => {
          // A city without sounds is still a whole city.
          console.warn("No sound:", error);
          state = "quiet";
        });
      }
      if (ctx.state === "suspended") rest();
    },
    turn(isOn: boolean) {
      on = isOn;
      rest();
    },
    rest,

    /** Once for each picture. */
    frame(game: Game, isSpeaking: boolean, volume: Volume) {
      // Also taken when nobody hears it: otherwise everything of the last minutes would come at once.
      const heard = game.noises.take();
      if (!ctx || !mixer || !city || ctx.state !== "running") return;
      const at = ctx.currentTime + AHEAD;
      const { all, city: around, vehicles } = volume;
      for (const [bus, quiet, wanted] of [
        [mixer.car, LISTENS.car, vehicles],
        [mixer.drones, LISTENS.city, vehicles],
        [mixer.city, LISTENS.city, around],
      ] as const)
        bus.gain.setTargetAtTime((isSpeaking ? quiet : 1) * loudness(wanted), at, 0.25);
      mixer.master.gain.setTargetAtTime(loudness(all), at, 0.05);
      const ears = game.eye().at;
      city.follow(game, at);
      drones?.follow(game, at);
      if (game.cars && car) {
        car.follow(hearCar(game.cars), at);
        car.horn(game.cars.horn, at);
      }
      for (const one of heard) {
        if (one.id === "step" || one.id === "boom") {
          city.play(one, game, at);
          continue;
        }
        const far = groundDistance(one.at, ears) / HALF;
        const near = clamp(1 / (1 + far * far), 0, 1);
        if (near > 0.02) car?.play(one, near, at);
      }
    },
    dispose() {
      gone = true;
      car?.dispose();
      city?.dispose();
      drones?.dispose();
      void ctx?.close();
      ctx = mixer = car = city = drones = null;
    },
  };
}
