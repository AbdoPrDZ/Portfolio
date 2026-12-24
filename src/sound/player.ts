import type { Sound } from "@/lib/audio/bank";

export function toBuffer(
  ctx: BaseAudioContext,
  { samples, rate }: Pick<Sound, "samples" | "rate">,
) {
  const buffer = ctx.createBuffer(1, samples.length, rate);
  buffer.getChannelData(0).set(samples);
  return buffer;
}

/** Wind, before a filter gives it a tone. Its end goes over into its beginning. */
export function noise(ctx: BaseAudioContext, seconds: number) {
  const buffer = ctx.createBuffer(1, Math.round(seconds * ctx.sampleRate), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Always the same, so a test hears what a visitor hears.
  let seed = 1;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 48271) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  return buffer;
}

/** Plays sounds that end by themselves. */
export class Player {
  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly out: AudioNode,
  ) {}

  /** With `loops` in seconds it goes on for so long at most. The answer can make it quiet earlier. */
  once(
    buffer: AudioBuffer,
    loud: number,
    at: number,
    rate = 1,
    loops = 0,
    out = this.out,
    ended?: () => void,
  ) {
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = loud;
    source.connect(gain).connect(out);
    source.start(at);
    if (loops) {
      source.loop = true;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(loud, at + 0.02);
      gain.gain.setTargetAtTime(0, at + loops, 0.03);
      source.stop(at + loops + 0.3);
    }
    source.onended = () => {
      gain.disconnect();
      ended?.();
    };
    return gain;
  }
}
