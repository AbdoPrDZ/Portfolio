import { readSounds, type Sound } from "@/lib/audio/bank";
import { createGame, NO_INPUT, type Game } from "@/sim/game";
import { cityLevel } from "@/sim/levels/city";
import { STEP } from "@/sim/loop";
import type { Intent } from "@/sim/player/player";
import { headingTo, vec } from "@/sim/space";
import type { Noise } from "@/sim/noises";
import { createCarSound, hearCar, type Heard } from "@/sound/car";
import { createMixer } from "@/sound/mixer";

export const loadCar = async (): Promise<Sound[]> =>
  readSounds(await (await fetch("/assets/sounds/car.bin")).arrayBuffer());

/** The longest straight street of the city: 210 m to the east. */
const ROAD = { at: vec(-218, 0, 0), heading: Math.PI / 2 };

type Part = { name: string; until: number; does: Partial<Intent> };
/** What a driver does: everything that a car can sound like, one after the other. */
export const DRIVE: Part[] = [
  { name: "starts, and stands", until: 4, does: {} },
  { name: "full gas", until: 7.6, does: { move: { x: 0, y: 1 } } },
  { name: "rolls", until: 9.4, does: {} },
  { name: "turbo", until: 10.6, does: { move: { x: 0, y: 1 }, run: true } },
  { name: "extra turbo", until: 11.3, does: { move: { x: 0, y: 1 }, run: true, faster: true } },
  { name: "handbrake", until: 12.2, does: { brake: true } },
  { name: "gas again", until: 13.4, does: { move: { x: 0, y: 1 } } },
  { name: "drifts", until: 16, does: { move: { x: 0.8, y: 1 }, brake: true } },
  { name: "stands with the horn", until: 18.5, does: { brake: true, horn: true } },
  { name: "stands", until: 20, does: { brake: true } },
  { name: "gets out", until: 22, does: {} },
];
const LONG = DRIVE.at(-1)!.until;

type Moment = { at: number; heard: Heard; horn: boolean; noises: readonly Noise[]; gear: number };

/** Drives through the real city without a picture. */
async function drive(): Promise<Moment[]> {
  const game: Game = await createGame(cityLevel());
  const cars = game.cars!;
  const car = cars.all.find(({ id }) => id === "p")!;
  car.body.put(ROAD);
  const beside = vec(car.body.at.x, car.body.at.y, car.body.at.z - 2.4);
  game.teleport({ at: beside, heading: headingTo(beside, car.body.at) });
  const step = (intent: Partial<Intent>) =>
    game.frame(STEP, { ...NO_INPUT, intent: { ...NO_INPUT.intent, ...intent } });
  for (let i = 0; i < 12; i++) step({});
  game.interact();
  const moments: Moment[] = [];
  let left = false;
  let last = DRIVE[0]!;
  for (let at = 0; at < LONG; at += STEP) {
    const part = DRIVE.find(({ until }) => at < until)!;
    if (part.name === "gets out" && !left) {
      left = true;
      game.interact();
    }
    // A press is only one moment.
    step({ ...part.does, faster: part !== last && part.does.faster });
    last = part;
    moments.push({
      at,
      heard: hearCar(cars),
      horn: cars.horn,
      noises: game.noises.take(),
      gear: cars.engine.gear,
    });
  }
  game.dispose();
  return moments;
}

/** The whole drive as sound, much faster than anybody could hear it. */
export async function renderDrive(rate = 48000) {
  const [moments, sounds] = await Promise.all([drive(), loadCar()]);
  const ctx = new OfflineAudioContext(1, LONG * rate, rate);
  const car = createCarSound(ctx, createMixer(ctx).car, sounds);
  for (const { at, heard, horn, noises } of moments) {
    car.follow(heard, at);
    car.horn(horn, at);
    for (const noise of noises) car.play(noise, 1, at);
  }
  return { moments, buffer: await ctx.startRendering() };
}
