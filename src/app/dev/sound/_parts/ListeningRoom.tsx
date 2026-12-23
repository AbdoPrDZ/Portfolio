"use client";

import { useEffect, useRef, useState } from "react";
import type { Sound } from "@/lib/audio/bank";
import { TURNS } from "@/sim/car/engine";
import { createCarSound, type CarSound, type Heard } from "@/sound/car";
import { createMixer } from "@/sound/mixer";
import { Player, toBuffer } from "@/sound/player";
import { DRIVE, loadCar, renderDrive } from "./drive";

type Room = { ctx: AudioContext; out: AudioNode; car: CarSound; sounds: Sound[] };

const REST: Heard = {
  rpm: TURNS.idle,
  load: 0,
  on: 1,
  boost: false,
  speed: 0,
  bend: 0,
  slides: 0,
  locked: false,
  paved: true,
};
const SLIDERS = [
  ["rpm", 300, 6200],
  ["load", 0, 1],
  ["speed", 0, 36],
  ["bend", 0, 30],
  ["slides", 0, 1],
] as const;

export function ListeningRoom() {
  const room = useRef<Room | null>(null);
  const [sounds, setSounds] = useState<Sound[]>([]);
  const [heard, setHeard] = useState(REST);
  const [runs, setRuns] = useState(false);
  const [state, setState] = useState("");

  useEffect(() => {
    void loadCar().then(setSounds);
    Object.assign(window, { renderDrive });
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
    const out = createMixer(ctx).car;
    return (room.current = { ctx, out, sounds, car: createCarSound(ctx, out, sounds) });
  };
  const play = (buffer: (ctx: AudioContext) => AudioBuffer, loops = 0) => {
    const { ctx, out } = enter();
    new Player(ctx, out).once(buffer(ctx), 0.8, ctx.currentTime + 0.02, 1, loops);
  };

  const button = "rounded-xl border border-white/25 px-3 py-2 text-sm hover:bg-white/10";
  return (
    <>
      <h2 className="mt-8 text-lg font-semibold">A drive</h2>
      <p className="mt-1 text-mist">{DRIVE.map(({ name }) => name).join(", ")}.</p>
      <button
        type="button"
        className={`${button} mt-3`}
        onClick={() => {
          enter();
          setState("One moment …");
          void renderDrive().then(({ buffer }) => {
            setState("");
            play(() => buffer);
          });
        }}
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
            step="any"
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
        {(["boost", "locked", "paved"] as const).map((name) => (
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
