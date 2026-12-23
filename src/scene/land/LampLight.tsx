"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  ShaderMaterial,
  type Mesh,
} from "three";
import type { Place } from "@/city/kit/land";
import { draped } from "@/city/kit/terrain";
import type { Point } from "@/city/plan";
import { air } from "@/scene/sky/air";
import type { Vec3 } from "@/sim/space";

/** How far the light of a lamp reaches on the ground, in metres. */
export const LAMP_REACH = 7;
/** Over the ground, so the two never fight for the same place. */
const HIGH = 0.03;

/** Where there is light at night: under every lamp, and before every door. */
export const lampsOf = (places: Place[], doors: Vec3[]): Vec3[] => [
  ...places.flatMap(({ objects }) =>
    objects.filter(({ role }) => role === "lamp").map(({ at }) => at),
  ),
  ...doors,
];

/** A round light on the ground for each lamp, all in one shape. */
function poolsGeometry(lamps: Vec3[]) {
  const [positions, from, index]: [number[], number[], number[]] = [[], [], []];
  for (const { x, z } of lamps) {
    const r = LAMP_REACH;
    const [cx, cy] = [x, -z];
    const square: Point[] = [
      [cx - r, cy - r],
      [cx + r, cy - r],
      [cx + r, cy + r],
      [cx - r, cy + r],
    ];
    for (const part of draped(square)) {
      const first = positions.length / 3;
      for (const { at, high } of part) {
        positions.push(at[0], high + HIGH, -at[1]);
        from.push((at[0] - cx) / r, (at[1] - cy) / r);
      }
      for (let i = 1; i < part.length - 1; i++) index.push(first, first + i, first + i + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(from, 2));
  geometry.setIndex(index);
  return geometry;
}

const createSurface = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: { uNight: air.uniforms.uNight, uLamp: air.uniforms.uLamp },
    vertexShader: /* glsl */ `
      varying vec2 vFrom; varying float vFar;
      void main() {
        vFrom = uv;
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        vFar = -seen.z;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uNight; uniform vec3 uLamp;
      varying vec2 vFrom; varying float vFar;
      void main() {
        float away = length(vFrom);
        float light = pow(max(0.0, 1.0 - away), 1.6) * 0.62 * uNight * (1.0 - smoothstep(90.0, 330.0, vFar) * 0.7);
        gl_FragColor = vec4(uLamp * light, 1.0);
      }`,
  });

/** The light of the street lamps on the ground, from dusk on. */
export function LampLight({ lamps }: { lamps: Vec3[] }) {
  const mesh = useRef<Mesh>(null);
  const made = useMemo(() => ({ shape: poolsGeometry(lamps), surface: createSurface() }), [lamps]);
  useEffect(
    () => () => {
      made.shape.dispose();
      made.surface.dispose();
    },
    [made],
  );
  const drawn = useRef(0);
  useFrame(() => {
    // Drawn at first in any case, so its program is ready when the evening comes.
    drawn.current += 1;
    if (mesh.current) mesh.current.visible = drawn.current < 4 || air.uniforms.uNight.value > 0.01;
  });
  return <mesh ref={mesh} geometry={made.shape} material={made.surface} renderOrder={1} />;
}
