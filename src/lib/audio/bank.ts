/**
 * Many sounds in one small file. Each number of a sound is stored as its step from the one before, in 4 bits (IMA
 * ADPCM). Formats like MP3 add silence at both ends, and then every round of a loop would be heard as a click.
 */

export type Sound = {
  id: string;
  /** Numbers for each second. */
  rate: number;
  samples: Float32Array;
  /** Its end goes over into its beginning. */
  loop?: boolean;
  /** Only for an engine: the turns for each minute at which it was built. */
  rpm?: number;
};

type Entry = Omit<Sound, "samples"> & { length: number; from: number; first: number; step: number };

const STEPS = Array.from({ length: 89 }, (_, i) => Math.floor(7 * 1.1 ** i + 0.5)).map((step, i) =>
  i === 88 ? 32767 : Math.min(step, 32767),
);
const NEXT = [-1, -1, -1, -1, 2, 4, 6, 8];
const limit = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));

/** What the reader hears after one code. The writer uses it too, so both always agree. */
function hear(state: { value: number; step: number }, code: number) {
  const step = STEPS[state.step]!;
  let by = step >> 3;
  if (code & 4) by += step;
  if (code & 2) by += step >> 1;
  if (code & 1) by += step >> 2;
  state.value = limit(state.value + (code & 8 ? -by : by), -32768, 32767);
  state.step = limit(state.step + NEXT[code & 7]!, 0, 88);
  return state.value;
}

function encode(samples: Float32Array, start: { value: number; step: number }) {
  const state = { ...start };
  const codes = new Uint8Array(Math.ceil(samples.length / 2));
  for (let i = 0; i < samples.length; i++) {
    const wanted = Math.round(limit(samples[i]!, -1, 1) * 32767);
    const gap = wanted - state.value;
    const step = STEPS[state.step]!;
    const code = (gap < 0 ? 8 : 0) | Math.min(7, Math.floor((Math.abs(gap) * 4) / step));
    hear(state, code);
    codes[i >> 1]! |= code << ((i & 1) * 4);
  }
  return { codes, state };
}

export function packSounds(sounds: Sound[]): Uint8Array {
  let from = 0;
  const parts: Uint8Array[] = [];
  const entries = sounds.map(({ samples, ...sound }): Entry => {
    const first = Math.round(limit(samples[0] ?? 0, -1, 1) * 32767);
    // The first steps fit to how loud the sound is at its end, so a loop starts as well as it goes on.
    const { state } = encode(samples.slice(-400), { value: first, step: 40 });
    const { codes } = encode(samples, { value: first, step: state.step });
    const entry = { ...sound, length: samples.length, from, first, step: state.step };
    parts.push(codes);
    from += codes.length;
    return entry;
  });
  const head = new TextEncoder().encode(JSON.stringify(entries));
  const file = new Uint8Array(4 + head.length + from);
  new DataView(file.buffer).setUint32(0, head.length, true);
  file.set(head, 4);
  let at = 4 + head.length;
  for (const part of parts) {
    file.set(part, at);
    at += part.length;
  }
  return file;
}

export function readSounds(file: ArrayBuffer): Sound[] {
  const length = new DataView(file).getUint32(0, true);
  const entries = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, length))) as Entry[];
  const codes = new Uint8Array(file, 4 + length);
  return entries.map(({ length: size, from, first, step, ...sound }) => {
    const samples = new Float32Array(size);
    const state = { value: first, step };
    for (let i = 0; i < size; i++) {
      const code = (codes[from + (i >> 1)]! >> ((i & 1) * 4)) & 15;
      samples[i] = hear(state, code) / 32768;
    }
    return { ...sound, samples };
  });
}
