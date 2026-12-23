// The sounds of the car, from recordings of real ones: a Camaro, a Corvette, a Charger and their doors.

import { join } from "node:path";
import type { Sound } from "../../src/lib/audio/bank.ts";
import { clamp } from "../../src/sim/space.ts";
import {
  bandsOf,
  cut,
  level,
  loud,
  once,
  readWav,
  resample,
  shape,
  steady,
  turnsOf,
  weave,
  type Take,
} from "./sound.ts";

/** An engine has nothing above 12 kHz that a car lets out. */
const ENGINE = 24000;
const REST = 32000;

const CAMARO = "370277";
const CORVETTE = "432638";

/** A place in a recording, in seconds, and between which turns for each minute the engine is there. */
type Place = [file: string, from: number, to: number, low: number, high: number, window?: number];
type Loop = { id: string; rpm: number; places: Place[]; follows: number };

/** `follows`: how much its sound is brought near to the others, from 0 to 1. Near idle an engine sounds different. */
const LOOPS: Loop[] = [
  { id: "idle", rpm: 850, places: [[CAMARO, 1.85, 2.95, 780, 930, 16384]], follows: 0.25 },
  { id: "pull", rpm: 1225, places: [[CORVETTE, 1.6, 2.85, 1130, 1330, 8192]], follows: 0.4 },
  {
    id: "pull",
    rpm: 2050,
    places: [
      [CORVETTE, 3.2, 4.0, 1700, 2450, 8192],
      [CORVETTE, 5.12, 5.75, 1700, 2450, 8192],
      [CORVETTE, 6.15, 6.95, 1650, 2450, 8192],
    ],
    follows: 0.6,
  },
  { id: "pull", rpm: 3800, places: [[CAMARO, 3.5, 4.2, 3000, 5000]], follows: 0.6 },
  { id: "pull", rpm: 4600, places: [[CAMARO, 10.3, 12.3, 3900, 5400]], follows: 0.6 },
  { id: "pull", rpm: 5600, places: [[CAMARO, 12.5, 14.5, 4900, 6300]], follows: 0.6 },
  { id: "roll", rpm: 3800, places: [[CAMARO, 4.25, 5.1, 2800, 4900]], follows: 0.4 },
  { id: "roll", rpm: 5300, places: [[CAMARO, 7.05, 7.9, 4300, 6500]], follows: 0.4 },
];

const mean = (rows: number[][]) =>
  rows[0]!.map((_, i) => rows.reduce((sum, row) => sum + row[i]!, 0) / rows.length);

export function carSounds(folder: string): Sound[] {
  const files = new Map<string, Take>();
  const take = (id: string, from: number, to: number) => {
    const file = files.get(id) ?? readWav(join(folder, `${id}.wav`));
    files.set(id, file);
    return cut(file, from, to);
  };

  const woven = LOOPS.map(({ rpm, places }) => {
    const cycle = 120 / rpm;
    const takes = places.map(([id, from, to, low, high, window]) => {
      const part = take(id, from, to);
      const path = turnsOf(part, low, high, window);
      return level(steady(part, path, rpm, ENGINE), Math.max(0.12, cycle * 1.5));
    });
    return weave(takes, {
      seconds: 2.6,
      piece: Math.max(0.3, cycle * 4),
      fade: 0.06,
      seek: cycle,
    });
  });
  // One voice for all of them: between two loops nobody hears that they come from two cars.
  const voice = (id: string) =>
    mean(
      woven
        .filter((_, i) => LOOPS[i]!.id === id && LOOPS[i]!.rpm > 3000)
        .map((one) => bandsOf(one)),
    );
  const voices = { pull: voice("pull"), roll: voice("roll") };
  const engine = woven.map((loop, i): Sound => {
    const { id, rpm, follows } = LOOPS[i]!;
    const wanted = id === "roll" ? voices.roll : voices.pull;
    const own = bandsOf(loop);
    const gains = own.map((one, k) => clamp((wanted[k]! - one) * follows, -9, 9));
    return {
      id: id === "idle" ? "idle" : `${id}-${rpm}`,
      rpm,
      loop: true,
      ...loud(shape(loop, gains)),
    };
  });

  const noise = (
    id: string,
    takes: Take[],
    piece: number,
    seconds: number,
    wanted = 0.16,
  ): Sound => {
    const even = takes.map((one) => level(resample(one, REST), 0.2));
    return {
      id,
      loop: true,
      ...loud(weave(even, { seconds, piece, fade: 0.09, seek: 0.02 }), wanted),
    };
  };
  const single = (id: string, part: Take, how?: Parameters<typeof once>[1]): Sound => ({
    id,
    ...once(resample(part, REST), how),
  });

  return [
    ...engine,
    single("start", take(CORVETTE, 0.68, 2.3), { ends: 0.55 }),
    noise("horn", [take("331542", 15.95, 17.4)], 0.5, 1.2),
    noise("squeal", [take("233558", 0.16, 1.0)], 0.4, 1.8),
    noise("screech", [take("233557", 0.08, 0.62)], 0.24, 1.6),
    noise("skid", [take("426021", 0.2, 1.32)], 0.4, 1.8),
    noise("gravel", [take("267904", 0.08, 1.0), take("267904", 6.72, 7.75)], 0.35, 2.2),
    single("door-opens", take("411526", 0.3, 0.62)),
    single("door-shuts", take("208695", 0.12, 0.57)),
    single("knock", take("50698", 0.22, 0.75)),
    single("crash", take("346299", 3.7, 4.75), { ends: 0.5 }),
  ];
}
