import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, ShaderMaterial } from "three";
import { HEARS } from "@/sim/exhibits/car";

const PARTS = 14;

/** A flat fan of the width of the sensor's cone: x is the part of its angle, and z the part of its length. */
export function senseShape() {
  const points: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= PARTS; i++) {
    const side = (i / PARTS) * 2 - 1;
    points.push(side, 0, 0, side, 0, 1);
    if (i < PARTS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.setIndex(index);
  return geometry;
}

/** What the sensor hears: rings go out, come back from what they meet, and a line shows where the car stops. */
export const senseSurface = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: DoubleSide,
  uniforms: {
    /** Metres to what it hears, and to where the car stops. */
    uFar: { value: 1 },
    uStop: { value: 1 },
    uTime: { value: 0 },
    /** From 0 to 1: the whole fan. */
    uShown: { value: 0 },
    uFree: { value: new Color() },
    uNear: { value: new Color() },
  },
  vertexShader: /* glsl */ `
    uniform float uFar; uniform float uStop;
    varying float vFar; varying float vSide;
    void main() {
      vSide = position.x;
      vFar = position.z * max(uFar, uStop + 0.06);
      float angle = position.x * ${HEARS.cone.toFixed(3)};
      vec3 at = vec3(sin(angle) * vFar, 0.0, cos(angle) * vFar);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform float uFar; uniform float uStop; uniform float uTime; uniform float uShown;
    uniform vec3 uFree; uniform vec3 uNear;
    varying float vFar; varying float vSide;
    void main() {
      float edge = 1.0 - smoothstep(0.72, 1.0, abs(vSide));
      float isHeard = step(vFar, uFar);
      // Out, and weaker on the way back.
      float out1 = smoothstep(0.72, 1.0, fract(vFar * 1.1 - uTime * 2.6));
      float back = smoothstep(0.86, 1.0, fract(-vFar * 1.1 - uTime * 2.6)) * 0.5;
      float fade = 1.0 - smoothstep(0.0, 9.0, vFar) * 0.75;
      // Brighter where the sound meets something.
      float met = smoothstep(uFar - 0.3, uFar, vFar) * 0.5;
      float rings = (0.2 + 0.7 * max(max(out1, back), met)) * fade * edge * isHeard;
      float wide = max(fwidth(vFar) * 1.5, 0.03);
      float line = (1.0 - smoothstep(wide, wide * 2.0, abs(vFar - uStop))) * smoothstep(1.0, 0.94, abs(vSide));
      vec3 colour = mix(uFree, uNear, max(line, step(uFar, uStop + 0.02)));
      float shown = max(rings, line * 0.95) * uShown;
      if (shown < 0.004) discard;
      gl_FragColor = vec4(colour, shown);
      #include <colorspace_fragment>
    }`,
});
