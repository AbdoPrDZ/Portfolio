import { MeshLambertMaterial } from "three";
import { lit } from "@/scene/sky/air";

/**
 * What each point of a guide robot is made of, from 0 to 1: how metallic, how rough, how much it shines by itself, and how
 * much of its surroundings it sees. Corners see little.
 */
export const MADE = "made";

/**
 * Metal is only what it mirrors. The robots stand in rooms, so they mirror a room: a dark floor, brighter walls and a row of
 * lamps. Two soft lights go with the eyes of the visitor, a cold one from above and a warm one from below, so that every
 * edge of the body can be read.
 */
const METAL = /* glsl */ `
{
  float metal = vMade.x;
  float rough = vMade.y;
  vec3 mirrored = reflect(-geometryViewDir, geometryNormal);
  vec3 to = mirrored * mat3(viewMatrix);
  vec3 base = mix(vec3(0.045), diffuseColor.rgb, metal);
  float away = 1.0 - clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
  away *= away * away;
  vec3 above = vec3(1.0);
  #if NUM_HEMI_LIGHTS > 0
  above = hemisphereLights[ 0 ].skyColor + uInAbove;
  #endif
  float soft = 0.04 + rough * 0.4;
  float lamps = smoothstep(0.46 - soft, 0.46 + soft, to.y) * (1.0 - 0.8 * smoothstep(0.82 - soft, 0.82 + soft, to.y));
  // A door and a window on two sides of the room: without them the walls would be one grey band around the body.
  float sides = pow(abs(sin(atan(to.x, to.z) * 1.5 + 0.7)), 3.0) * smoothstep(-0.15, 0.1, to.y) * (1.0 - smoothstep(0.3, 0.5, to.y));
  float walls = smoothstep(-0.1 - soft, 0.05 + soft, to.y);
  vec3 seen = above * (0.02 + 0.07 * walls + 0.16 * sides + 0.5 * lamps);
  float tight = mix(26.0, 3.5, rough);
  vec3 cold = above * vec3(0.1, 0.5, 0.56) * pow(max(dot(mirrored, normalize(vec3(-0.6, 0.66, 0.45))), 0.0), tight);
  seen += cold + above * vec3(0.8, 0.4, 0.14) * pow(max(dot(mirrored, normalize(vec3(0.5, -0.75, 0.2))), 0.0), tight * 0.7) * 0.42;
  float sun = dot(geometryNormal, directLight.direction);
  if (sun > 0.0 && directLight.color.g > 0.01) {
    float meets = max(dot(geometryNormal, normalize(directLight.direction + geometryViewDir)), 0.0);
    seen += directLight.color * sun * pow(meets, mix(260.0, 18.0, rough)) * mix(5.0, 0.6, rough);
  }
  outgoingLight = outgoingLight * (1.0 - metal * 0.8) * mix(0.35, 1.0, vMade.w)
    + (seen * (base + (1.0 - rough) * 0.5 * away) + cold * metal * 0.3) * vMade.w;
  // A light is brightest where it looks at somebody.
  outgoingLight = mix(outgoingLight, diffuseColor.rgb * mix(0.55, 1.5, 1.0 - away) + vec3(0.22) * pow(1.0 - away, 9.0), vMade.z);
}
`;

/** All guide robots share it: their colours are in the points of their shapes. */
export const robotSurface = lit(new MeshLambertMaterial({ vertexColors: true }), "inside", {
  name: "guide",
  more(shader) {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nattribute vec4 ${MADE}; varying vec4 vMade;`,
      )
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvMade = ${MADE};`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec4 vMade;")
      .replace("#include <opaque_fragment>", `${METAL}\n#include <opaque_fragment>`);
  },
});
