import type { Sound } from "@/lib/audio/bank";
import { TURNS } from "@/sim/car/engine";
import type { Cars } from "@/sim/car/cars";
import { clamp, mix } from "@/sim/space";
import type { Noise } from "@/sim/noises";
import { noise, Player, toBuffer } from "./player";

/** Everything about the car of the visitor that can be heard. */
export type Heard = {
  rpm: number;
  load: number;
  on: number;
  /** 1 with the turbo, and 2 with the extra turbo. */
  boost: number;
  /** In metres per second. */
  speed: number;
  /** How hard it goes through a bend, in metres per second squared. */
  bend: number;
  slides: number;
  locked: boolean;
  paved: boolean;
};

export function hearCar({ engine, mine }: Cars): Heard {
  const { rpm, load, on } = engine;
  const body = mine?.body;
  return {
    rpm,
    load,
    on,
    boost: body?.boost ?? 0,
    speed: Math.abs(body?.speed ?? 0),
    bend: Math.abs((body?.speed ?? 0) * (body?.yaw ?? 0)),
    slides: body?.isPaved ? body.marks.rear : 0,
    locked: body?.isLocked ?? false,
    paved: body?.isPaved ?? true,
  };
}

/** How loud the parts are, compared with each other. */
const MIX = {
  engine: 0.62,
  whine: 0.05,
  air: 0.05,
  start: 0.62,
  squeal: 0.15,
  screech: 0.13,
  skid: 0.3,
  gravel: 0.42,
  wind: 0.2,
  road: 0.24,
  horn: 0.5,
  doors: 0.4,
  knock: 0.75,
};
/**
 * The supercharger turns 2.36 times as fast as the engine and sends out four waves of air with each turn. Its whine is
 * what this car is known for. No free recording has it alone, so it is made here.
 */
const WHINE = (2.36 * 4) / 60;
/** How loud it is at full load: as usual, with the turbo, and with the extra turbo. */
const SINGS = [1, 1.5, 2.2];
/** The highest speed at which the tyres change, in metres per second, and up to how much of it the wind gets louder. */
const FAST = 36;
const STORM = 1.75;

type Loop = { rpm: number; gain: GainNode; rate: AudioParam };

export type CarSound = ReturnType<typeof createCarSound>;

/** All sounds of the car. They follow it, and every change goes softly, so nothing ever clicks. */
export function createCarSound(ctx: BaseAudioContext, out: AudioNode, sounds: Sound[]) {
  const buffers = new Map(sounds.map((sound) => [sound.id, toBuffer(ctx, sound)]));
  const player = new Player(ctx, out);
  const hiss = noise(ctx, 2);
  /** How loud something was asked to be last: a value that stays the same is not sent again. */
  const last = new Map<AudioParam, number>();
  const go = (param: AudioParam, value: number, at: number, soft = 0.03) => {
    const old = last.get(param);
    if (old !== undefined && Math.abs(old - value) <= Math.abs(old) * 0.003 + 1e-5) return;
    last.set(param, value);
    param.setTargetAtTime(value, at, soft);
  };

  let running: ReturnType<typeof run> | null = null;
  /** Since when nobody hears it any more. */
  let silent = 0;

  /** Everything that sounds without an end. It is built when the car starts, and taken away after it stands. */
  function run(at: number) {
    const sources: AudioScheduledSourceNode[] = [];
    const gain = (to: AudioNode, value = 0) => {
      const node = ctx.createGain();
      node.gain.value = value;
      node.connect(to);
      return node;
    };
    const filter = (to: AudioNode, type: BiquadFilterType, hertz: number, q = 0.7) => {
      const node = ctx.createBiquadFilter();
      node.type = type;
      node.frequency.value = hertz;
      node.Q.value = q;
      node.connect(to);
      return node;
    };
    const loop = (id: string | AudioBuffer, to: AudioNode) => {
      const node = ctx.createBufferSource();
      node.buffer = typeof id === "string" ? buffers.get(id)! : id;
      node.loop = true;
      node.connect(to);
      // Not all from their first moment: together they would sound like a machine.
      node.start(at, node.buffer.duration * ((sources.length * 0.618) % 1));
      sources.push(node);
      return node;
    };

    const all = gain(out, 1);
    // The engine: louder and brighter when it works.
    const volume = gain(all);
    const tone = filter(volume, "lowpass", 2000, 0.5);
    const body = filter(tone, "lowshelf", 110);
    body.gain.value = 3;
    const warm = ctx.createWaveShaper();
    warm.curve = Float32Array.from(
      { length: 257 },
      (_, i) => Math.tanh((i / 128 - 1) * 1.7) / 1.25,
    );
    warm.connect(body);
    const loops = new Map<string, Loop>();
    for (const { id, rpm } of sounds) {
      if (!rpm) continue;
      const own = gain(warm);
      loops.set(id, { rpm, gain: own, rate: loop(id, own).playbackRate });
    }
    const row = (kind: string) =>
      [...loops]
        .filter(
          ([id, { rpm }]) =>
            id === "idle" || id.startsWith(kind) || (rpm < 2500 && kind === "roll"),
        )
        .map(([, one]) => one)
        .sort((a, b) => a.rpm - b.rpm);
    const rows = [row("pull"), row("roll")] as const;

    const whine = gain(all);
    const whineTone = filter(whine, "highpass", 180);
    const whistles = [1, 2, 3.02].map((times, i) => {
      const node = ctx.createOscillator();
      node.type = "sine";
      node.connect(gain(whineTone, [1, 0.42, 0.16][i]!));
      node.start(at);
      sources.push(node);
      return { times, frequency: node.frequency };
    });
    const air = gain(all);
    const airTone = filter(air, "bandpass", 2600, 0.6);
    loop(hiss, airTone);

    // The tyres and the wind.
    const [squeal, screech, skid, gravel] = ["squeal", "screech", "skid", "gravel"].map((id) => {
      const own = gain(all);
      return { gain: own.gain, rate: loop(id, own).playbackRate };
    }) as [Tyre, Tyre, Tyre, Tyre];
    const wind = gain(all);
    const windTone = filter(wind, "bandpass", 500, 0.4);
    loop(hiss, windTone);
    const road = gain(all);
    const roadTone = filter(road, "lowpass", 260, 0.5);
    loop(hiss, roadTone);

    return {
      follow({ rpm, load, on, boost, speed, bend, slides, locked, paved }: Heard, at: number) {
        const turns = Math.max(rpm, 300);
        const high = clamp((turns - TURNS.idle) / (TURNS.most - TURNS.idle), 0, 1);
        // Below 2,300 turns an engine that is pushed sounds like one that pulls, only quieter.
        const pull = Math.sqrt(load);
        const shares = new Map<Loop, number>();
        rows.forEach((loops, i) => {
          const part = i ? Math.sqrt(1 - pull * pull) : pull;
          let k = loops.findLastIndex(({ rpm }) => rpm <= turns);
          k = clamp(k, 0, loops.length - 2);
          const [low, next] = [loops[k]!, loops[k + 1]!];
          const between = Math.log(turns / low.rpm) / Math.log(next.rpm / low.rpm);
          const over = clamp((between - 0.2) / 0.6, 0, 1);
          for (const [one, share] of [
            [low, Math.cos((over * Math.PI) / 2)],
            [next, Math.sin((over * Math.PI) / 2)],
          ] as const)
            shares.set(one, (shares.get(one) ?? 0) + (part * share) ** 2);
        });
        for (const one of loops.values()) {
          go(one.gain.gain, Math.sqrt(shares.get(one) ?? 0), at, 0.025);
          go(one.rate, clamp(turns / one.rpm, 0.25, 3), at, 0.015);
        }
        const strong = mix(0.42, 1, load) * mix(0.62, 1, high);
        go(volume.gain, MIX.engine * on * strong, at);
        go(tone.frequency, mix(1500, 3800, high) * mix(0.75, 3, load), at);

        const hertz = turns * WHINE;
        for (const { times, frequency } of whistles) go(frequency, hertz * times, at, 0.02);
        const sings = high ** 1.3 * mix(0.12, SINGS[boost] ?? 1, load) * on;
        go(whine.gain, MIX.whine * sings, at, 0.05);
        go(air.gain, MIX.air * high * load * on * (boost > 1 ? 1.8 : 1), at, 0.05);

        const fast = clamp(speed / FAST, 0, 1);
        const wobble = Math.sin(at * 5.1) * 0.02 + Math.sin(at * 12.7) * 0.012;
        const slip = locked ? 0 : slides;
        // Tyres cry a little before they let go.
        const cries = paved ? clamp((bend - 13) / 15, 0, 1) * clamp(speed / 12, 0, 1) * 0.35 : 0;
        const moves = clamp(speed / 6, 0, 1);
        go(squeal.gain, MIX.squeal * Math.max(slip * moves, cries), at, 0.05);
        go(squeal.rate, mix(0.72, 1.02, fast) + wobble, at, 0.05);
        const burns = boost > 0 && speed < 14 ? slides : 0;
        go(screech.gain, MIX.screech * Math.max(locked && paved ? moves : 0, burns), at, 0.04);
        go(screech.rate, mix(0.68, 0.98, fast) + wobble, at, 0.05);
        const skids = paved ? Math.max(slip * moves, locked ? moves : 0, cries * 0.6) : 0;
        go(skid.gain, MIX.skid * skids, at, 0.05);
        go(skid.rate, mix(0.8, 1.25, fast), at, 0.05);
        const rolls = paved ? 0 : clamp(speed / 14, 0, 1);
        go(gravel.gain, MIX.gravel * rolls * (slides || locked ? 1.4 : 1), at, 0.06);
        go(gravel.rate, mix(0.62, 1.2, fast), at, 0.06);

        // Only the wind goes on to get louder at the speeds of the turbo.
        const storm = clamp(speed / FAST, 0, STORM);
        go(wind.gain, MIX.wind * storm ** 1.6, at, 0.1);
        go(windTone.frequency, mix(280, 950, storm), at, 0.1);
        go(road.gain, MIX.road * fast * (paved ? 1 : 1.5), at, 0.08);
        go(roadTone.frequency, mix(120, 420, fast), at, 0.08);
      },
      end(at: number) {
        go(all.gain, 0, at, 0.05);
        for (const source of sources) source.stop(at + 0.4);
        // Taken out of the graph when the last one is over.
        sources.at(-1)!.onended = () => all.disconnect();
      },
    };
  }

  const horn = { gain: null as GainNode | null };

  return {
    /** What is heard until the next call. `at` is the time of the sound card. */
    follow(heard: Heard, at: number) {
      const isHeard = heard.on > 0 || heard.speed > 0.2 || heard.rpm > 1;
      if (isHeard) {
        silent = at;
        running ??= run(at);
      }
      running?.follow(heard, at);
      if (running && at - silent > 1) {
        running.end(at);
        running = null;
        last.clear();
      }
    },
    /** Something that is heard once. `near` is 1 beside it. */
    play({ id, strength }: Noise, near: number, at: number) {
      const once = (sound: string, loud: number, rate = 1) =>
        player.once(buffers.get(sound)!, loud * near, at, rate);
      if (id === "starts") once("start", MIX.start);
      if (id === "door-opens") once("door-opens", MIX.doors * 0.7);
      if (id === "door-shuts") once("door-shuts", MIX.doors);
      if (id === "knock") {
        once("knock", MIX.knock * Math.min(1, 0.3 + strength), mix(1.15, 0.85, strength));
        if (strength > 0.45) once("crash", MIX.knock * (strength - 0.25), mix(1.2, 0.95, strength));
      }
    },
    horn(isOn: boolean, at: number) {
      if (isOn === (horn.gain !== null)) return;
      if (!isOn) {
        horn.gain!.gain.setTargetAtTime(0, at, 0.025);
        horn.gain = null;
        return;
      }
      horn.gain = player.once(buffers.get("horn")!, MIX.horn, at, 1, 8);
    },
    dispose() {
      running?.end(ctx.currentTime);
      running = null;
    },
  };
}

type Tyre = { gain: AudioParam; rate: AudioParam };
