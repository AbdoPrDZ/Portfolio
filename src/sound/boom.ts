import { clamp } from "@/sim/space";

// What is heard when somebody reaches their highest speed: the air closes behind them. A deep blow with two short cracks,
// as behind a real jet, and a long breath after it. It is calculated here and not loaded.

export const RATE = 24000;
const LASTS = 1.5;

export function boom() {
  const wave = new Float32Array(Math.round(LASTS * RATE));
  let seed = 31;
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 2 - 1;
  let [phase, dull, duller, last] = [0, 0, 0, 0];
  for (let i = 0; i < wave.length; i++) {
    const time = i / RATE;
    // The tone of the blow falls within a moment.
    phase += ((34 + 118 * Math.exp(-time * 13)) / RATE) * 2 * Math.PI;
    const blow = Math.tanh(Math.sin(phase) * 1.8) * Math.exp(-time * 5.2);
    const noise = random();
    const sharp = noise - last;
    last = noise;
    const second = Math.max(0, time - 0.052);
    const cracks = Math.exp(-time * 120) + (time > 0.052 ? 0.7 * Math.exp(-second * 90) : 0);
    // The breath gets darker while it fades.
    dull += (noise - dull) * clamp(0.42 * Math.exp(-time * 3.4) + 0.025, 0, 1);
    duller += (dull - duller) * 0.012;
    const breath = (dull - duller) * Math.min(1, time / 0.03) * Math.exp(-time * 2.7);
    const ends = clamp((LASTS - time) / 0.25, 0, 1);
    wave[i] =
      (blow * 0.95 + sharp * cracks * 0.3 + breath * 1.15) * Math.min(1, time / 0.002) * ends;
  }
  const most = wave.reduce((so, value) => Math.max(so, Math.abs(value)), 0);
  return wave.map((value) => (value / most) * 0.92);
}
