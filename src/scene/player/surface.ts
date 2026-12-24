import { MeshLambertMaterial } from "three";
import { MADE } from "@/scene/robot/surface";
import { lit } from "@/scene/sky/air";

/** 1 while the visitor is in a building. */
export const isIndoors = { value: 0 };
/** How much the legs shine, from 0 to 1, how far the light has run up in them, and how orange it is, from 0 to 1. */
export const legs = { shine: { value: 0 }, runs: { value: 0 }, hot: { value: 0 } };

/**
 * Polished armour and dark metal. They are only what they mirror: outside the sky over a darker ground, and in a room its
 * lamps, its walls and its floor.
 */
const POLISHED = /* glsl */ `
{
  float metal = vMade.x;
  float rough = vMade.y;
  vec3 to = reflect(-geometryViewDir, geometryNormal) * mat3(viewMatrix);
  float facing = clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
  float away = (1.0 - facing) * (1.0 - facing);
  away *= away;
  vec3 base = mix(vec3(0.045), diffuseColor.rgb, metal);
  float soft = 0.03 + rough * 0.4;
  vec3 above = vec3(1.0);
  #if NUM_HEMI_LIGHTS > 0
  above = hemisphereLights[ 0 ].skyColor + mix(uOutAbove, uInAbove, vRoom);
  #endif
  vec3 seen;
  if (vRoom > 0.5) {
    float lamps = smoothstep(0.46 - soft, 0.46 + soft, to.y) * (1.0 - 0.75 * smoothstep(0.84 - soft, 0.84 + soft, to.y));
    float sides = pow(abs(sin(atan(to.x, to.z) * 1.5 + 0.7)), 3.0) * smoothstep(-0.15, 0.1, to.y) * (1.0 - smoothstep(0.3, 0.5, to.y));
    seen = above * (0.03 + 0.07 * smoothstep(-0.1 - soft, 0.05 + soft, to.y) + 0.14 * sides + 0.42 * lamps);
  } else {
    vec3 sky = uOpen > 0.5 ? skyAt(vec3(to.x, max(to.y, 0.015), to.z)) : vec3(0.75, 0.84, 0.95);
    seen = mix(above * 0.05, pow(sky, vec3(2.2)), smoothstep(-0.06 - soft, 0.05 + soft, to.y));
  }
  float sun = dot(geometryNormal, directLight.direction);
  if (sun > 0.0 && directLight.color.g > 0.01) {
    float meets = max(dot(geometryNormal, normalize(directLight.direction + geometryViewDir)), 0.0);
    seen += directLight.color * sun * pow(meets, mix(320.0, 20.0, rough)) * mix(5.0, 0.6, rough);
  }
  outgoingLight = outgoingLight * (1.0 - metal * 0.8) * vMade.w + seen * (base + (1.0 - rough) * 0.75 * away) * vMade.w;
  // Whoever runs has light in the legs. It runs up in them, and the armour beside it mirrors it.
  float leg = uShine * smoothstep(1.02, 0.5, vHigh);
  float wave = 0.72 + 0.28 * sin(vHigh * 17.0 - uRuns);
  outgoingLight += mix(vec3(0.05, 0.36, 1.0), vec3(1.0, 0.27, 0.02), uHot) * leg * wave * (0.22 + 1.5 * away + 0.5 * metal) * (0.35 + 0.65 * smoothstep(0.75, 0.0, vHigh));
  // A light is brightest where it looks at somebody.
  vec3 lamp = diffuseColor.rgb * mix(0.7, 1.7, facing) + vec3(0.25) * pow(facing, 9.0);
  lamp = mix(lamp, mix(vec3(0.3, 0.95, 1.35), vec3(1.4, 0.62, 0.16), uHot) * mix(1.6, 4.2, facing) * wave, leg);
  float sole = leg * smoothstep(0.034, 0.012, vHigh);
  outgoingLight = mix(outgoingLight, lamp, max(vMade.z, sole));
}
`;

/** The surface of the visitor. It has the light of the place where they are, in the street and in the rooms. */
export const visitorSurface = lit(new MeshLambertMaterial({ vertexColors: true }), "outside", {
  name: "visitor",
  hasRooms: true,
  more(shader) {
    shader.uniforms.uIndoors = isIndoors;
    shader.uniforms.uShine = legs.shine;
    shader.uniforms.uRuns = legs.runs;
    shader.uniforms.uHot = legs.hot;
    shader.vertexShader = shader.vertexShader
      .replace(
        "attribute float room;",
        `uniform float uIndoors; attribute vec4 ${MADE}; varying vec4 vMade; varying float vHigh;`,
      )
      .replace("vRoom = room;", `vRoom = uIndoors; vMade = ${MADE}; vHigh = position.y;`);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec4 vMade; varying float vHigh; uniform float uShine; uniform float uRuns; uniform float uHot;`,
      )
      .replace("#include <opaque_fragment>", `${POLISHED}\n#include <opaque_fragment>`);
  },
});
