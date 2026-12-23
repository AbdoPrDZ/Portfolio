// The sounds of the city: water, birds, wind, the night, steps, doors, and people who talk.

import { join } from "node:path";
import type { Sound } from "../../src/lib/audio/bank.ts";
import {
  babble,
  cut,
  level,
  loud,
  luck,
  once,
  readWav,
  resample,
  weave,
  without,
  type Take,
} from "./sound.ts";

/** What each sound needs: birds and crickets sing higher than a voice. */
const HIGH = 32000;
const MIDDLE = 24000;

export function citySounds(folder: string): Sound[] {
  const files = new Map<string, Take>();
  const take = (id: string, from = 0, to = Infinity) => {
    const file = files.get(id) ?? readWav(join(folder, `${id}.wav`));
    files.set(id, file);
    return cut(file, from, Math.min(to, file.samples.length / file.rate));
  };

  /** Goes on for ever. `even` is over how many seconds it is made equally loud. */
  const loop = (
    id: string,
    part: Take,
    seconds: number,
    { rate = MIDDLE, low = 60, even = 2.5, piece = 1.6, fade = 0.3, wanted = 0.12 } = {},
  ): Sound => {
    const own = level(without(resample(part, rate), low), even);
    return { id, loop: true, ...loud(weave([own], { seconds, piece, fade, seek: 0.012 }), wanted) };
  };
  const single = (
    id: string,
    part: Take,
    {
      low = 60,
      rate = MIDDLE,
      ...how
    }: { low?: number; rate?: number } & Parameters<typeof once>[1] = {},
  ): Sound => ({ id, ...once(without(resample(part, rate), low), how) });

  const voice = (id: string, seed: number, parts: Take[]): Sound => {
    const own = parts.map((part) => level(without(resample(part, MIDDLE), 90), 1.2));
    return { id, ...once(babble(own, 4.6, luck(seed)), { peak: 0.8 }) };
  };

  return [
    loop("birds", take("427085", 10, 23.5), 8, { rate: HIGH, low: 700, even: 6, wanted: 0.09 }),
    loop("crickets", take("220281", 1, 14), 5, { rate: HIGH, low: 900 }),
    loop("frogs", take("363112", 0.3, 17), 6, { low: 400, piece: 2.2 }),
    loop("leaves", take("371719", 0.5, 9), 5, { low: 130 }),
    loop("fountain", take("387955", 2, 14), 4, { rate: HIGH, low: 150 }),
    loop("fall", take("395105", 0.5, 12), 4, { low: 45 }),
    loop("shore", take("394304", 0.5, 12), 3.5, { low: 200 }),
    loop("few-talk", take("260121", 0.5, 25), 7, { low: 110, piece: 2.6 }),
    loop("many-talk", take("260122", 0.5, 19.5), 6, { low: 110, piece: 2.4 }),
    loop("room", take("232794", 2, 10), 3, { rate: 16000, low: 50 }),
    loop("lift", take("257905", 1.62, 2.78), 1.6, { piece: 0.4, fade: 0.2, even: 0.6 }),
    loop("motor", take("116608", 17.15, 17.75), 1.2, {
      piece: 0.2,
      fade: 0.08,
      even: 0.2,
      low: 200,
    }),

    voice("voice-1", 11, [take("400726"), take("400727"), take("400733"), take("400744")]),
    voice("voice-2", 23, [take("175234", 0.6, 4.4)]),
    voice("voice-3", 37, [take("87681", 0.1, 5.9)]),
    voice("voice-4", 5, [take("429037"), take("429038")]),
    voice("voice-5", 71, [take("400733"), take("400744"), take("400726"), take("400727")]),

    single("step-stone-1", take("422756", 0, 0.24), { rate: HIGH }),
    single("step-stone-2", take("422762", 0, 0.22), { rate: HIGH }),
    single("step-stone-3", take("422756", 0.46, 0.6), { rate: HIGH, ends: 0.03 }),
    single("step-stone-4", take("422762", 0.33, 0.45), { rate: HIGH, ends: 0.03 }),
    single("step-floor-1", take("405114", 0.03, 0.4)),
    single("step-floor-2", take("405114", 0.92, 1.32)),
    single("step-floor-3", take("405114", 2.32, 2.7)),
    single("step-floor-4", take("405114", 3.42, 3.82)),
    single("step-grass-1", take("422739", 0, 0.5), { low: 150 }),
    single("step-grass-2", take("422739", 0.72, 1.2), { low: 150 }),
    single("step-grass-3", take("422745", 0, 0.45), { low: 150 }),
    single("step-grass-4", take("422745", 0.66, 1.06), { low: 150 }),
    single("step-water-1", take("406761", 0.02, 0.5)),
    single("step-water-2", take("406763", 0.02, 0.5)),
    single("step-water-3", take("391948", 0, 0.5)),
    single("splash", take("398038", 0.04, 0.62), { ends: 0.2 }),
    single("stroke-1", take("316579", 0.1, 0.95), { begins: 0.12, ends: 0.3 }),
    single("stroke-2", take("316579", 0.8, 1.7), { begins: 0.12, ends: 0.3 }),
    single("slides-open", take("191950", 1.55, 2.4), { begins: 0.06, ends: 0.25 }),
    single("slides-shut", take("191950", 4.95, 5.85), { begins: 0.15, ends: 0.2 }),
    single("lift-opens", take("331218", 1.75, 3.0), { begins: 0.1, ends: 0.35 }),
    single("lift-shuts", take("331214", 2.95, 4.35), { begins: 0.15, ends: 0.35 }),
  ];
}
