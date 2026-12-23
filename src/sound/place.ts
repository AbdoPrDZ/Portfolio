import type { Game } from "@/sim/game";
import { clamp, headingTo, turnBetween, type Vec3 } from "@/sim/space";
import type { Player } from "./player";

/** Where the visitor hears from: their own place, turned as they look. */
export type Listener = { at: Vec3; heading: number };
export const listenerOf = (game: Game): Listener => ({
  at: game.player.view(game.between).at,
  heading: game.camera.heading,
});

export const distance = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** From 1, beside it, to 0. At `half` metres it has a quarter of its power, as in the open air. */
export const near = (metres: number, half: number) => 1 / (1 + (metres / half) ** 2);
/** From -1, only in the left ear, to 1. What is close is heard with both. */
export function side({ at, heading }: Listener, from: Vec3) {
  const metres = Math.hypot(from.x - at.x, from.z - at.z);
  const turn = turnBetween(heading, headingTo(at, from));
  return -Math.sin(turn) * 0.75 * clamp((metres - 0.5) / 3, 0, 1);
}

export type Voice = {
  /** How loud it is, and from which side it comes. */
  put: (loud: number, side: number, at: number) => void;
  /** How fast it is played: 1 is as it was recorded. */
  pace: (rate: number, at: number) => void;
  end: (at: number) => void;
};

/** A sound that goes on, somewhere around the visitor. It costs nothing while it is too quiet to be heard. */
export function createVoice(
  ctx: BaseAudioContext,
  player: Player,
  out: AudioNode,
  buffer: AudioBuffer,
  { from = 0, rate = 1, soft = 0.12 } = {},
): Voice {
  let playing: { gain: GainNode; pan: StereoPannerNode; source: AudioBufferSourceNode } | null =
    null;
  let [loudness, wide, speed] = [0, 0, rate];
  let ends = 0;

  function begin(at: number) {
    const gain = ctx.createGain();
    const pan = ctx.createStereoPanner();
    const source = ctx.createBufferSource();
    gain.gain.value = 0;
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = speed;
    source.connect(gain).connect(pan).connect(out);
    source.start(at, from % buffer.duration);
    source.onended = () => pan.disconnect();
    return { gain, pan, source };
  }
  function stop(at: number) {
    playing?.gain.gain.setTargetAtTime(0, at, 0.04);
    playing?.source.stop(at + 0.3);
    playing = null;
    loudness = 0;
  }

  return {
    put(loud, side, at) {
      if (loud < 0.0008) {
        // It waits a little, so somebody who walks at its edge does not start it again and again.
        if (playing && loudness > 0) {
          playing.gain.gain.setTargetAtTime(0, at, soft);
          loudness = 0;
          ends = at + 2;
        } else if (playing && at > ends) stop(at);
        return;
      }
      if (!playing) {
        playing = begin(at);
        wide = side;
        playing.pan.pan.setValueAtTime(side, at);
      }
      if (Math.abs(loud - loudness) > loudness * 0.02) {
        playing.gain.gain.setTargetAtTime(loud, at, soft);
        loudness = loud;
      }
      if (Math.abs(side - wide) > 0.015) {
        playing.pan.pan.setTargetAtTime(side, at, 0.05);
        wide = side;
      }
    },
    pace(next, at) {
      if (Math.abs(next - speed) < 0.005) return;
      speed = next;
      playing?.source.playbackRate.setTargetAtTime(next, at, 0.08);
    },
    end: stop,
  };
}
