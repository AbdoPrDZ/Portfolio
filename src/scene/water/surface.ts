import {
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  ShaderMaterial,
  Vector2,
  Vector3,
} from "three";
import { hills, NOISE } from "@/scene/sky/noise";
import { air, OPEN_LIGHT } from "@/scene/sky/air";
import { WASH, WAVES } from "@/city/kit/waves";
import { WAVES_GLSL } from "./waves";

// All water of the city: what lies still or flows, what falls, and the spray in the air. It has no lamps of its
// own in the scene: it reads the sun, the sky and the shadows from `air`.

/** Waves: how they lean in red and green, and how high they are in blue. The picture begins again at its edges. */
function wavePicture() {
  const parts = [
    [hills(6, 23), 0.5],
    [hills(13, 29), 0.3],
    [hills(29, 31), 0.2],
  ] as const;
  const at = (x: number, y: number) =>
    parts.reduce((sum, [noise, part]) => sum + noise(x % NOISE, y % NOISE) * part, 0);
  const high = Float32Array.from({ length: NOISE * NOISE }, (_, i) =>
    at(i % NOISE, Math.floor(i / NOISE)),
  );
  const heightOf = (x: number, y: number) => high[(y % NOISE) * NOISE + (x % NOISE)]!;
  const data = new Uint8Array(NOISE * NOISE * 4);
  for (let y = 0; y < NOISE; y++) {
    for (let x = 0; x < NOISE; x++) {
      const i = (y * NOISE + x) * 4;
      const here = heightOf(x, y);
      data[i] = 127.5 + (heightOf(x + 1, y) - heightOf(x + NOISE - 1, y)) * 900;
      data[i + 1] = 127.5 + (heightOf(x, y + 1) - heightOf(x, y + NOISE - 1)) * 900;
      data[i + 2] = here * 255;
      data[i + 3] = 255;
    }
  }
  const picture = new DataTexture(data, NOISE, NOISE, RGBAFormat);
  picture.wrapS = picture.wrapT = RepeatWrapping;
  picture.magFilter = LinearFilter;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  picture.anisotropy = 4;
  picture.needsUpdate = true;
  return picture;
}

/** What all three programs know about the light. */
const LIGHT = /* glsl */ `
  ${OPEN_LIGHT}
  uniform float uTime; uniform sampler2D uWaves;
`;

const shared = () => ({
  ...air.uniforms,
  uTime: { value: 0 },
  uWaves: { value: wavePicture() },
  /** Half the height of the picture on the screen, for the size of a drop. */
  uHalf: { value: 400 },
  /** Where the fall meets the lake: from here the waves go out. */
  uFall: { value: new Vector2() },
  /** Where somebody stands or swims in the water, and how much they move it, from 0 to 1. */
  uWader: { value: new Vector3() },
});

/**
 * Water that lies or flows. Its points say with `water` how deep it is, how much foam there is, how much of the
 * land it mirrors, and how much it is lit from below at night. `flow` is where it goes, in metres a second.
 */
const still = (uniforms: ReturnType<typeof shared>, isSea = false) =>
  new ShaderMaterial({
    name: isSea ? "sea" : "still",
    defines: isSea ? { SEA: 1 } : {},
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec4 water; attribute vec2 flow;
      uniform mat4 uFarMatrix;
      varying vec3 vAt; varying vec3 vShade; varying vec4 vWater; varying vec2 vFlow;
      #ifdef SEA
      uniform float uTime;
      /** How much higher than usual the water is here, and how far the last wave has run up the sand. */
      varying vec2 vWave;
      ${WAVES_GLSL}
      #endif
      void main() {
        vAt = position; vWater = water; vFlow = flow;
        #ifdef SEA
        vWave = vec2(0.0);
        if (flow.y > 0.5) {
          vWave = vec2(liftOf(position.x, flow.x, uTime), washAt(position.x, uTime));
          // Where the sand is higher than the sea, what runs up lies on it.
          float sand = position.y - water.x + 0.015 + 0.0003 * distance(position, cameraPosition);
          vAt.y = max(position.y + vWave.x, sand);
        }
        #endif
        vShade = (uFarMatrix * vec4(vAt, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${LIGHT}
      uniform vec2 uFall; uniform vec3 uWader;
      varying vec3 vAt; varying vec3 vShade; varying vec4 vWater; varying vec2 vFlow;
      #ifdef SEA
      varying vec2 vWave;
      ${WAVES_GLSL}
      #endif
      void main() {
        vec3 toward = vAt - cameraPosition;
        float away = length(toward);
        toward /= away;
        float deep = vWater.x; float foamy = vWater.y;
        #ifdef SEA
        vec2 at = vAt.xz;
        #else
        vec2 at = vAt.xz - vFlow * uTime;
        #endif

        vec3 large = texture2D(uWaves, at * 0.045 + vec2(0.011, 0.007) * uTime).rgb;
        vec3 middle = texture2D(uWaves, at * 0.13 + vec2(-0.019, 0.015) * uTime).rgb;
        vec3 small = texture2D(uWaves, at * 0.41 + vec2(0.05, -0.037) * uTime).rgb;
        vec2 lean = (large.xy - 0.5) * 0.5 + (middle.xy - 0.5) * 0.7 + (small.xy - 0.5) * 0.8;
        #ifdef SEA
        // Long waves from far out, in two directions that never meet in the same way again. Calm and rough places
        // go over the water, so nobody sees that the picture repeats.
        vec2 turned = mat2(0.829, 0.559, -0.559, 0.829) * at;
        vec3 swell = texture2D(uWaves, turned * 0.0107 + vec2(0.004, 0.0062) * uTime).rgb;
        vec3 roll = texture2D(uWaves, turned.yx * 0.0263 + vec2(-0.007, 0.009) * uTime).rgb;
        float rough = texture2D(uWaves, at * 0.0019 + vec2(0.0011, 0.0004) * uTime).b;
        lean = lean * 0.55 * (0.35 + 1.3 * rough) + (swell.xy - 0.5) * 0.75 + (roll.xy - 0.5) * 0.6;
        lean *= 0.36 / (1.0 + away * 0.0045);
        // Metres from the shore, and the wave that passes this place: from the foot of its front, over its head, to the
        // end of its back.
        float out_ = vFlow.x;
        vec2 wave = passing(vAt.x, out_ + (middle.b - 0.5) * 1.6, uTime);
        float front = frontAt(out_);
        float up_ = wave.x / front;
        float back = (wave.x - front) / (1.0 - front);
        float rises = risesAt(vAt.x, out_) * wave.y;
        float slope = up_ < 1.0 ? 6.0 * up_ * (1.0 - up_) / front : -4.2 * exp(-(wave.x - front) * 4.2);
        lean.y += clamp(slope * rises * ${(WAVES.high / WAVES.apart).toFixed(5)}, -0.4, 0.85);
        // It breaks where the water gets flat, from its head down, and its foam stays behind it. Not everywhere at once.
        float strong = smoothstep(26.0, 11.0, out_) * smoothstep(-1.0, 3.0, out_) * smoothstep(0.35, 0.8, wave.y + (rough - 0.5) * 0.5);
        float head = smoothstep(0.62 - 0.45 * strong, 1.0, up_) * (1.0 - smoothstep(0.0, 0.1 + 0.3 * strong, back));
        float breaks = max(head * strong, head * 0.5 * smoothstep(46.0, 24.0, out_));
        float trail = up_ < 1.0 ? 0.0 : strong * pow(1.0 - clamp(back, 0.0, 1.0), 1.6) * 0.55;
        // After it the water runs up the sand and back.
        deep += vWave.x + vWave.y;
        #else
        lean *= (0.32 + foamy * 1.1) / (1.0 + away * 0.012);
        #endif
        // Rings that go out from the fall.
        vec2 fromFall = vAt.xz - uFall;
        float far = length(fromFall);
        lean += fromFall / max(far, 0.1) * sin(far * 1.9 - uTime * 3.6) * 0.16 * exp(-far * 0.11) * vWater.z;
        // And smaller ones around somebody in the water.
        vec2 fromWader = vAt.xz - uWader.xy;
        float near = length(fromWader);
        float stirred = uWader.z * exp(-near * 0.75);
        lean += fromWader / max(near, 0.1) * sin(near * 8.0 - uTime * 9.0) * 0.55 * stirred;
        foamy = max(foamy, stirred * 0.45);
        vec3 up = normalize(vec3(-lean.x, 1.0, -lean.y));

        float sun = sunAt(vShade);
        vec3 mirror = reflect(toward, up);
        mirror.y = max(abs(mirror.y), 0.02);
        mirror = normalize(mirror);
        vec3 seen = skyAt(mirror);
        // The mountain behind the lake, and the lower banks on its other sides.
        float north = -normalize(mirror.xz).y;
        float bank = mix(0.07, 0.42, smoothstep(0.35, 1.0, north)) + (large.b - 0.5) * 0.1;
        vec3 land = lit(mix(vec3(0.1, 0.17, 0.07), vec3(0.17, 0.17, 0.15), smoothstep(0.1, 0.4, mirror.y)), 0.45, 1.0);
        seen = mix(seen, land, smoothstep(bank, bank - 0.09, mirror.y) * 0.85 * vWater.z);

        float edge = pow(1.0 - max(dot(-toward, up), 0.0), 5.0);
        float mirrors = 0.03 + 0.8 * edge;
        #ifdef SEA
        vec3 body = lit(mix(vec3(0.14, 0.53, 0.53), vec3(0.012, 0.085, 0.13), smoothstep(0.0, 3.4, deep + (rough - 0.5) * 0.9)), 0.6, sun);
        #else
        vec3 body = lit(mix(vec3(0.17, 0.42, 0.42), vec3(0.018, 0.1, 0.14), smoothstep(0.0, 1.7, deep)), 0.6, sun);
        #endif
        #ifdef SEA
        // The light shines through the thin head of a wave.
        float thin = rises * smoothstep(0.25, 0.95, up_) * (1.0 - smoothstep(0.0, 0.22, back));
        body = mix(body, lit(vec3(0.16, 0.66, 0.58), 0.75, sun), thin * 0.62);
        #endif
        body += vec3(0.12, 0.55, 0.75) * vWater.w * uNight * (0.45 + 0.35 * large.b);
        vec3 colour = mix(body, seen, mirrors);
        #ifdef SEA
        float cover = max(mix(0.3, 1.0, smoothstep(0.0, 2.4, deep)), mirrors);
        #else
        float cover = max(mix(0.42, 0.9, smoothstep(0.0, 1.5, deep)), mirrors);
        #endif

        // The sun or the moon on the waves.
        float glint = pow(max(dot(mirror, uLight), 0.0), 420.0) * 1.7 + pow(max(dot(mirror, uLight), 0.0), 40.0) * 0.12;
        vec3 shine = uSunlight / max(max(uSunlight.r, uSunlight.g), 0.4) * glint * sun;
        colour += shine;

        float curls = texture2D(uWaves, at * 0.32 + vec2(0.03, 0.05) * uTime).b * 0.6
          + texture2D(uWaves, at * 0.9 - vec2(0.06, 0.02) * uTime).b * 0.4;
        #ifdef SEA
        // Turned and larger once more: otherwise one sees from above that the lace repeats.
        curls = mix(curls, texture2D(uWaves, turned * 0.083 + vec2(0.02, -0.013) * uTime).b, 0.42);
        float shore = max(max(breaks * 0.95, trail), smoothstep(0.09, 0.0, deep) * 0.6) + smoothstep(16.0, 0.0, out_) * 0.1;
        // Far out only the highest waves have white heads.
        shore += smoothstep(0.62, 0.8, swell.b * 0.5 + roll.b * 0.5) * 0.2 * smoothstep(420.0, 60.0, away);
        #else
        float shore = smoothstep(0.34, 0.02, deep) * 0.42 * (0.7 + 0.3 * sin(uTime * 0.9 + at.x * 0.7 + at.y * 0.5));
        #endif
        #ifdef SEA
        // Dense at the head of a wave, and behind it a thin lace that dissolves.
        float foam = smoothstep(0.9 - shore, 1.2 - shore * 0.94, curls + 0.28) * mix(0.66, 1.0, breaks);
        #else
        float foam = smoothstep(0.98 - foamy * 0.72 - shore, 1.08 - foamy * 0.6 - shore, curls + 0.28);
        #endif
        colour = mix(colour, lit(vec3(0.85, 0.92, 0.95), 0.6, sun), foam * 0.9);
        cover = max(cover, foam * 0.9) + glint * 0.5;

        #ifdef SEA
        cover = clamp(cover, 0.0, 1.0) * smoothstep(0.0, 0.02, deep);
        // Where the last wave has been the sand is dark.
        float wet = smoothstep(${(-WASH * 0.9).toFixed(3)}, ${(-WASH * 0.45).toFixed(3)}, vWater.x) * 0.4;
        colour = mix(lit(vec3(0.1, 0.085, 0.06), 0.5, sun), colour, cover / max(cover + wet * (1.0 - cover), 0.001));
        cover += wet * (1.0 - cover);
        gl_FragColor = vec4(haze(colour, toward, away * 0.86), cover);
        #else
        gl_FragColor = vec4(haze(colour, toward, away), clamp(cover, 0.0, 1.0) * smoothstep(0.0, 0.05, deep));
        #endif
      }`,
  });

/**
 * Water that falls or flies. Each point knows for how many seconds its water has been on the way, so the streaks
 * become longer as it gets faster. A jet is a band that always turns to the eye.
 */
const falling = (uniforms: ReturnType<typeof shared>) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms,
    vertexShader: /* glsl */ `
      /** Metres across, seconds on the way, seconds of the whole way, and how much it shines at night. */
      attribute vec4 fall;
      /** Where a jet goes, and how wide it is to this side. For a sheet: 0. */
      attribute vec4 band;
      uniform mat4 uFarMatrix;
      varying vec4 vFall; varying float vSide; varying vec3 vAt; varying vec3 vShade;
      void main() {
        vAt = position; vFall = fall; vSide = sign(band.w);
        if (band.w != 0.0) vAt += normalize(cross(band.xyz, cameraPosition - position)) * band.w;
        vShade = (uFarMatrix * vec4(vAt, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${LIGHT}
      varying vec4 vFall; varying float vSide; varying vec3 vAt; varying vec3 vShade;
      void main() {
        float when = vFall.y - uTime;
        float wide = texture2D(uWaves, vec2(vFall.x * 0.09, when * 0.55)).b;
        float fine = texture2D(uWaves, vec2(vFall.x * 0.37 + 0.3, when * 1.15)).b;
        float threads = texture2D(uWaves, vec2(vFall.x * 1.3 + 0.7, when * 1.9)).b;
        float streak = wide * 0.35 + fine * 0.35 + threads * 0.3;
        float part = vFall.y / vFall.z;
        // Smooth where it leaves the edge, and broken into white threads further down.
        float broken = smoothstep(0.02, 0.45, part);
        float cover = mix(0.62, smoothstep(0.36, 0.6, streak), broken);
        // A jet is round, and at its end it breaks into drops.
        cover *= 1.0 - vSide * vSide * 0.9;
        cover *= 1.0 - smoothstep(0.8, 1.0, part + (threads - 0.5) * 0.5) * abs(sign(vSide)) * 0.9;
        vec3 toward = vAt - cameraPosition;
        float away = length(toward);
        float sun = sunAt(vShade);
        vec3 colour = lit(mix(vec3(0.42, 0.66, 0.72), vec3(0.92, 0.97, 1.0), clamp(broken * (0.35 + streak), 0.0, 1.0)), 0.62, sun);
        colour += vec3(0.3, 0.62, 0.8) * uNight * vFall.w * mix(0.75, 0.35, part);
        gl_FragColor = vec4(haze(colour, toward / away, away), cover);
      }`,
  });

/** Drops and mist: points that fly for a while and begin again. */
const spray = (uniforms: ReturnType<typeof shared>) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec3 flight;
      /** Seconds in the air, where in that time it is now, its size in metres, and how thick it is. */
      attribute vec4 drop;
      uniform float uTime; uniform float uHalf; uniform mat4 uFarMatrix;
      varying float vThick; varying vec3 vShade; varying float vAway; varying vec3 vToward;
      void main() {
        float part = fract(uTime / drop.x + drop.y);
        float when = part * drop.x;
        vec3 at = position + flight * when - vec3(0.0, drop.z > 0.5 ? 0.12 : 4.9, 0.0) * when * when;
        vThick = drop.w * smoothstep(0.0, 0.18, part) * (1.0 - smoothstep(0.35, 1.0, part));
        vShade = (uFarMatrix * vec4(at, 1.0)).xyz;
        vToward = at - cameraPosition;
        vAway = length(vToward);
        // Close to the eye it would only be a grey curtain.
        vThick *= smoothstep(1.0, 5.0, vAway);
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
        gl_PointSize = min(300.0, drop.z * (0.6 + part) * projectionMatrix[1][1] * uHalf / gl_Position.w);
      }`,
    fragmentShader: /* glsl */ `
      ${LIGHT}
      varying float vThick; varying vec3 vShade; varying float vAway; varying vec3 vToward;
      void main() {
        float from = length(gl_PointCoord - 0.5) * 2.0;
        float thick = pow(max(0.0, 1.0 - from), 1.5) * vThick;
        if (thick < 0.004) discard;
        vec3 colour = lit(vec3(0.92, 0.96, 1.0), 0.6, sunAt(vShade));
        gl_FragColor = vec4(haze(colour, vToward / vAway, vAway), thick);
      }`,
  });

export function waterSurfaces() {
  const uniforms = shared();
  const made = {
    still: still(uniforms),
    sea: still(uniforms, true),
    falling: falling(uniforms),
    spray: spray(uniforms),
  };
  return {
    ...made,
    uniforms,
    dispose() {
      uniforms.uWaves.value.dispose();
      for (const surface of Object.values(made)) surface.dispose();
    },
  };
}
