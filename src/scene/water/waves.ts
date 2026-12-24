import { ENDS, FRONT, WASH, WAVES } from "@/city/kit/waves";

const n = (value: number) => value.toFixed(4);

/** The formula of `src/city/kit/waves.ts` for the graphics card. Whoever changes one of them changes the other. */
export const WAVES_GLSL = /* glsl */ `
  float along(float x) {
    return 0.5 * sin(x * 0.017 + 0.6) + 0.26 * sin(x * 0.043 + 2.1) + 0.1 * sin(x * 0.101);
  }
  /** Where the water is in the wave that passes it, and how large that one is. */
  vec2 passing(float x, float far, float time) {
    float run = far / ${n(WAVES.apart)} + time / ${n(WAVES.every)} + along(x);
    float number = floor(run);
    return vec2(run - number, 0.72 + 0.28 * sin(number * 2.399 + x * 0.029 + 2.0 * sin(number * 1.7)));
  }
  float frontAt(float far) {
    return mix(${n(FRONT.steep)}, ${n(FRONT.flat)}, smoothstep(${n(FRONT.from)}, ${n(FRONT.to)}, far));
  }
  /** How high its waves are at a place, before anything passes it. */
  float risesAt(float x, float far) {
    return smoothstep(0.5, 13.0, far) * mix(1.0, 0.3, smoothstep(26.0, 64.0, far))
      * (1.0 - smoothstep(${n(ENDS.out[0])}, ${n(ENDS.out[1])}, far))
      * (1.0 - smoothstep(${n(ENDS.beside[0])}, ${n(ENDS.beside[1])}, abs(x)));
  }
  float liftOf(float x, float far, float time) {
    if (far <= 0.0) return 0.0;
    vec2 wave = passing(x, far, time);
    float front = frontAt(far);
    float shape = wave.x < front
      ? smoothstep(0.0, front, wave.x)
      : exp(-(wave.x - front) * 4.2) * (1.0 - smoothstep(0.72, 1.0, wave.x));
    float swell = 0.18 * sin(x * 0.035 + far * 0.058 + time * 0.74) + 0.11 * sin(x * -0.052 + far * 0.093 + time * 1.07 + 1.3);
    float ends = (1.0 - smoothstep(${n(ENDS.out[0])}, ${n(ENDS.out[1])}, far))
      * (1.0 - smoothstep(${n(ENDS.beside[0])}, ${n(ENDS.beside[1])}, abs(x)));
    return ${n(WAVES.high)} * wave.y * shape * risesAt(x, far) + swell * smoothstep(8.0, 46.0, far) * ends;
  }
  /** How far the last of a wave has run up the sand here, over the level of the sea. */
  float washAt(float x, float time) {
    vec2 wave = passing(x, 0.0, time);
    return ${n(WASH)} * wave.y * (0.14 + 0.86 * smoothstep(0.0, 0.24, wave.x) * (1.0 - smoothstep(0.24, 0.94, wave.x)));
  }`;
