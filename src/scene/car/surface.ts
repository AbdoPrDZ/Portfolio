import { MeshStandardMaterial } from "three";
import { lit } from "@/scene/sky/air";

/**
 * What the points of a car know besides their colour: how much of it is the paint of this car, how much they mirror,
 * and whether they are a light at the front or at the back. In the glass the first one marks what is only a dark veil,
 * and then the second one says how dark.
 */
export const PART = "part";
/** How much light of the sky gets into this corner of the car, and what is special about it: one of `KIND`. */
export const CORNER = "corner";
/**
 * A grille and a loudspeaker have a honeycomb. The line of light in the car has the colour of the light behind it, and
 * its buttons shine a little. Everything else in there gets the
 * light that goes from wall to wall, and at night that of its lamps.
 */
export const KIND = { none: 0, grille: 1, glow: 2, button: 3, inner: 4, speaker: 5 };

/** A honeycomb: 1 on its bars. `at` is in metres, and one cell is `wide`. */
const HONEYCOMB = /* glsl */ `
float honeycomb(vec2 at, float wide) {
  const vec2 cell = vec2(1.0, 1.7320508);
  vec2 place = at / wide;
  float fine = max(length(dFdx(place)), length(dFdy(place)));
  vec2 one = mod(place, cell) - cell * 0.5;
  vec2 two = mod(place + cell * 0.5, cell) - cell * 0.5;
  vec2 near = abs(dot(one, one) < dot(two, two) ? one : two);
  float gap = 0.5 - max(dot(near, cell * 0.5), near.x);
  // From far away the cells become one even grey.
  return mix(1.0 - smoothstep(0.09 - fine * 0.5, 0.09 + fine * 0.5, gap), 0.3, smoothstep(0.35, 0.9, fine));
}`;

/**
 * Paint and glass of a car. They mirror the real sky: without that no paint looks wet, and no glass looks like glass.
 * The fourth number of the colour of a car says how strong its brake lights shine.
 */
function carSurface(name: string, isGlass: boolean) {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: isGlass ? 0.06 : 0.22,
    metalness: 0,
    transparent: isGlass,
    depthWrite: !isGlass,
    // The shade under the car lies on the street.
    polygonOffset: isGlass,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  return lit(material, "outside", {
    name,
    clear: true,
    more(shader) {
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          attribute vec4 ${PART}; varying vec4 vPart;
          attribute vec2 ${CORNER}; varying vec2 vCorner; varying vec3 vOwn;`,
        )
        .replace(
          "#include <color_vertex>",
          `vColor = vec4(color, 1.0);
          vPart = ${PART}; vCorner = ${CORNER}; vOwn = position;
          #ifdef USE_BATCHING_COLOR
          vec4 own = getBatchingColor(getIndirectIndex(gl_DrawID));
          vColor.rgb = mix(vColor.rgb, vColor.rgb * own.rgb, vPart.x);
          vPart.w *= own.a;
          #endif`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\nvarying vec4 vPart; varying vec2 vCorner; varying vec3 vOwn; ${HONEYCOMB}`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          int kind = int(vCorner.y + 0.5);
          if (kind == ${KIND.grille} || kind == ${KIND.speaker}) {
            // Seen from the side to which it looks most.
            vec3 faced = abs(cross(dFdx(vOwn), dFdy(vOwn)));
            vec2 flat2 = faced.y > max(faced.x, faced.z) ? vOwn.xz : faced.x > faced.z ? vOwn.zy : vOwn.xy;
            diffuseColor.rgb *= mix(0.12, 3.4, honeycomb(flat2, kind == ${KIND.speaker} ? 0.0085 : 0.026));
          }
          // The line of light is orange at the third speed, like the light behind the car.
          if (kind == ${KIND.glow}) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.2, 0.0), uTail.w);`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.85, roughnessFactor, clamp(vPart.y, 0.0, 1.0));",
        )
        // In a corner there is less light from the sky. The sun has real shadows.
        .replace(
          "#include <aomap_fragment>",
          "#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= vCorner.x;",
        )
        .replace(
          "#include <emissivemap_fragment>",
          `{
            vec3 to = normalize(vToward);
            vec3 faces = inverseTransformDirection(normal, viewMatrix);
            vec3 seen = reflect(to, faces);
            // What is seen from the side mirrors more. The folded rims of the plates look away: they do not shine.
            float meets = dot(-to, faces);
            float edge = pow(1.0 - clamp(meets, 0.0, 1.0), 4.0) * smoothstep(-0.02, 0.16, meets);
            // Over the horizon the sky, and under it the ground, which is darker.
            vec3 sky = uOpen > 0.5 ? skyAt(vec3(seen.x, max(seen.y, 0.02), seen.z)) : vec3(0.75, 0.84, 0.95);
            sky = pow(sky, vec3(2.2)) * mix(0.16, 1.0, smoothstep(-0.05, 0.06, seen.y)) * vCorner.x;
            float mirrors = mix(0.1, 1.0, edge) * vPart.y ${isGlass ? "* (1.0 - vPart.x)" : ""};
            totalEmissiveRadiance += sky * mirrors;
            diffuseColor.rgb *= 1.0 - mirrors;
            ${
              isGlass
                ? "diffuseColor.a = mix(mix(0.26, 0.94, max(edge, mirrors)), vPart.y * vPart.w, vPart.x);"
                : ""
            }
            totalEmissiveRadiance += vec3(0.95, 0.98, 1.0) * vPart.z * (0.55 + uNight * 3.0);
            ${
              isGlass
                ? ""
                : `totalEmissiveRadiance += vec3(1.0, 0.035, 0.02) * vPart.w * 2.4;
            if (kind == ${KIND.glow}) totalEmissiveRadiance += diffuseColor.rgb * (0.9 + uNight * 0.9);
            else if (kind == ${KIND.button}) totalEmissiveRadiance += vColor.rgb * (0.12 + uNight * 0.5);
            else if (kind >= ${KIND.inner}) totalEmissiveRadiance += diffuseColor.rgb * vCorner.x * mix(vec3(0.62, 0.6, 0.56), vec3(0.42, 0.46, 0.58), uNight);`
            }
          }`,
        );
    },
  });
}

/** All cars share them. */
export const carPaint = carSurface("car", false);
export const carGlass = carSurface("car-glass", true);
