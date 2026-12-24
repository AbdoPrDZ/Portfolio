"use client";

import { useEffect, useRef, useState } from "react";
import type { Sound } from "@/lib/audio/bank";
import { TURNS } from "@/sim/car/engine";
import { boom, RATE } from "@/sound/boom";
import { createCarSound, type CarSound, type Heard } from "@/sound/car";
import { createJoints, MOVES, type MoveId } from "@/sound/joints";
import { createMixer } from "@/sound/mixer";
import { Player, toBuffer } from "@/sound/player";
import * as surf from "@/sound/surf";
import { BEACH, renderSurf } from "./beach";
import { DRIVE, loadCar, renderDrive } from "./drive";

type Joints = ReturnType<typeof createJoints>;
type Room = { ctx: AudioContext; out: AudioNode; car: CarSound; joints: Joints; sounds: Sound[] };

const REST: Heard = {
  rpm: TURNS.idle,
  load: 0,
  on: 1,
  boost: 0,
  speed: 0,
  bend: 0,
  slides: 0,
  locked: false,
  paved: true,
};
const SLIDERS = [
  ["rpm", 300, 6200],
  ["load", 0, 1],
  ["speed", 0, 64],
  ["bend", 0, 30],
  ["slides", 0, 1],
  ["boost", 0, 2],
] as const;

export function ListeningRoom() {
  const room = useRef<Room | null>(null);
  const [sounds, setSounds] = useState<Sound[]>([]);
  const [heard, setHeard] = useState(REST);
  const [runs, setRuns] = useState(false);
  const [state, setState] = useState("");

  useEffect(() => {
    void loadCar().then(setSounds);
    Object.assign(window, { renderDrive, renderSurf });
    return () => void room.current?.ctx.close();
  }, []);
  useEffect(() => {
    if (!runs) return;
    const timer = setInterval(() => {
      const now = room.current;
      now?.car.follow(heard, now.ctx.currentTime + 0.02);
    }, 16);
    return () => clearInterval(timer);
  }, [runs, heard]);

  const enter = () => {
    if (room.current) return room.current;
    const ctx = new AudioContext();
    const mixer = createMixer(ctx);
    const [out, car] = [mixer.car, createCarSound(ctx, mixer.car, sounds)];
    const joints = createJoints(ctx, new Player(ctx, mixer.city), mixer.city);
    return (room.current = { ctx, out, sounds, car, joints });
  };
  const play = (buffer: (ctx: AudioContext) => AudioBuffer, loops = 0) => {
    const { ctx, out } = enter();
    new Player(ctx, out).once(buffer(ctx), 0.8, ctx.currentTime + 0.02, 1, loops);
  };

  /** Something long is calculated first. */
  const listen = (made: Promise<AudioBuffer>) => {
    enter();
    setState("One moment …");
    void made.then((buffer) => {
      setState("");
      play(() => buffer);
    });
  };

  const button = "rounded-xl border border-white/25 px-3 py-2 text-sm hover:bg-white/10";
  return (
    <>
      <h2 className="mt-8 text-lg font-semibold">A drive</h2>
      <p className="mt-1 text-mist">{DRIVE.map(({ name }) => name).join(", ")}.</p>
      <button
        type="button"
        className={`${button} mt-3`}
        onClick={() => listen(renderDrive().then(({ buffer }) => buffer))}
      >
        Listen to the drive
      </button>{" "}
      <span role="status">{state}</span>
      <h2 className="mt-8 text-lg font-semibold">The engine</h2>
      <button
        type="button"
        aria-pressed={runs}
        className={`${button} mt-3`}
        onClick={() => {
          if (runs) enter().car.dispose();
          else enter();
          setRuns(!runs);
        }}
      >
        {runs ? "Stop" : "Run"}
      </button>
      {SLIDERS.map(([name, min, max]) => (
        <label key={name} className="mt-3 flex items-center gap-4">
          <span className="w-16">{name}</span>
          <input
            type="range"
            min={min}
            max={max}
            step={name === "boost" ? 1 : "any"}
            value={heard[name]}
            onChange={(event) => setHeard({ ...heard, [name]: +event.target.value })}
            className="flex-1 accent-cyan"
          />
          <span className="w-14 text-right tabular-nums">
            {heard[name].toFixed(name === "rpm" ? 0 : 2)}
          </span>
        </label>
      ))}
      <div className="mt-3 flex gap-6">
        {(["locked", "paved"] as const).map((name) => (
          <label key={name} className="flex gap-2">
            <input
              type="checkbox"
              checked={heard[name]}
              onChange={(event) => setHeard({ ...heard, [name]: event.target.checked })}
            />
            {name}
          </label>
        ))}
      </div>
      <h2 className="mt-8 text-lg font-semibold">Robots</h2>
      <p className="mt-1 text-mist">
        Louder than in the city, where they are only a part of the steps.
      </p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {(Object.keys(MOVES) as MoveId[]).map((id) => (
          <li key={id}>
            <button
              type="button"
              className={button}
              onClick={() => {
                const { ctx, joints } = enter();
                joints.does(id, { loud: 0.3, side: 0 }, ctx.currentTime + 0.02);
              }}
            >
              {id}
            </button>
          </li>
        ))}
        {(
          [
            ["walks", 1.3],
            ["runs", 8.6],
            ["rushes", 21],
            ["flashes", 30],
          ] as const
        ).map(([name, speed]) => (
          <li key={name}>
            <button
              type="button"
              className={button}
              onClick={() => {
                const { ctx, joints } = enter();
                const every = speed > 9 ? 0.2 : speed > 2 ? 0.34 : 0.56;
                for (let i = 0; i < 8; i++)
                  joints.step(
                    { loud: 0.3, side: i % 2 ? -0.1 : 0.1 },
                    speed,
                    ctx.currentTime + 0.02 + i * every,
                  );
              }}
            >
              {name}
            </button>
          </li>
        ))}
        {(["slides", "rushes"] as const).map((name) => (
          <li key={name}>
            <button
              type="button"
              className={button}
              onClick={() => {
                const { ctx, joints } = enter();
                const now = ctx.currentTime + 0.02;
                const loud = { slides: 0, rushes: 0, [name]: 0.4 };
                for (let i = 0; i <= 10; i++) joints.speeds(loud, 1 - i / 10, now + i * 0.09);
                joints.speeds({ slides: 0, rushes: 0 }, 0, now + 1);
              }}
            >
              {name === "slides" ? "slides to a stop" : "air at the second speed"}
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            className={button}
            onClick={() => play((ctx) => toBuffer(ctx, { samples: boom(), rate: RATE }))}
          >
            boom of the third speed
          </button>
        </li>
      </ul>
      <h2 className="mt-8 text-lg font-semibold">The sea</h2>
      <p className="mt-1 text-mist">Half a minute at each place, and what it is made of.</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {(Object.keys(BEACH) as (keyof typeof BEACH)[]).map((where) => (
          <li key={where}>
            <button type="button" className={button} onClick={() => listen(renderSurf(where))}>
              {where}
            </button>
          </li>
        ))}
        {(["deep", "roar", "hiss"] as const).map((id) => (
          <li key={id}>
            <button
              type="button"
              className={button}
              onClick={() =>
                play((ctx) => toBuffer(ctx, { samples: surf[id](), rate: surf.RATE }), 6)
              }
            >
              {id}
            </button>
          </li>
        ))}
      </ul>
      <h2 className="mt-8 text-lg font-semibold">Every sound</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {sounds.map((sound) => (
          <li key={sound.id}>
            <button
              type="button"
              className={button}
              onClick={() => play((ctx) => toBuffer(ctx, sound), sound.loop ? 4 : 0)}
            >
              {sound.id}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
