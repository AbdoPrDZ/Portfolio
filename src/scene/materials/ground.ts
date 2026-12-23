import { MeshLambertMaterial, type Texture } from "three";
import { lit } from "@/scene/sky/air";
import { grains } from "./grains";
import { GRAIN_NAMES } from "./sheet";

// What people walk on in the open: stone, asphalt and grass, each with its grain. It fills half of most pictures, so
// these programs do as little as they can.

const VERTEX = /* glsl */ `
varying vec2 vOn; varying vec2 vPlace;
`;
const FRAGMENT = ({ west, east, north, south }: Contact["area"]) => /* glsl */ `
uniform mediump sampler2DArray uGrains; uniform sampler2D uContact;
varying vec2 vOn; varying vec2 vPlace;
/** How much of the sky a place on the ground sees: less beside a wall and under a bench. */
float open() {
  return texture2D(uContact, (vPlace - vec2(${west}.0, ${north}.0)) / vec2(${east - west}.0, ${south - north}.0)).r;
}
float broad() { return texture(uGrains, vec3(vPlace * 0.023, ${GRAIN_NAMES.indexOf("concrete")}.0)).r; }
`;

type Shader = Parameters<MeshLambertMaterial["onBeforeCompile"]>[0];

/** Seen from above: how much of the sky each place sees, and which part of the city this is. */
type Contact = {
  texture: Texture;
  area: Record<"west" | "east" | "north" | "south", number>;
};

function prepare(shader: Shader, contact: Contact) {
  shader.uniforms.uGrains = { value: grains().texture };
  shader.uniforms.uContact = { value: contact.texture };
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${VERTEX}`)
    .replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvOn = uv; vPlace = (modelMatrix * vec4(position, 1.0)).xz;",
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${FRAGMENT(contact.area)}`)
    // Where the sky is hidden there is less of its light. The sun has shadows of its own.
    .replace(
      "#include <lights_fragment_end>",
      "irradiance *= mix(0.16, 1.0, open());\n#include <lights_fragment_end>",
    );
}

/**
 * Streets and squares. \`paved\` of a point is the layer of its grain, and how far it is from the middle of the line
 * that leads to a door, in metres.
 */
export const pavedSurface = (contact: Contact) =>
  lit(new MeshLambertMaterial({ vertexColors: true }), "outside", {
    name: "paved",
    more(shader) {
      prepare(shader, contact);
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec2 paved; varying vec2 vPaved;",
        )
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPaved = paved;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vPaved;")
        .replace(
          "#include <alphamap_fragment>",
          /* glsl */ `
          vec4 grain = texture(uGrains, vec3(vOn, floor(vPaved.x + 0.5)));
          diffuseColor.rgb *= grain.r * 2.0 * (0.72 + 0.56 * broad());
          float from = abs(vPaved.y);
          float soft = fwidth(vPaved.y);
          // A thin line of light lies in the dark strip that leads to a door.
          float inlay = 1.0 - smoothstep(0.03, 0.03 + max(soft, 0.004), from);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.55, 0.6), inlay);
          totalEmissiveRadiance += vec3(0.12, 0.62, 0.85) * inlay * (0.14 + 0.9 * uNight);`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          /* glsl */ `
          vec2 lean = (grain.gb * 2.0 - 1.0) * 0.55;
          normal = normalize(normal + mat3(viewMatrix) * vec3(lean.x, 0.0, -lean.y));`,
        )
        .replace(
          "#include <opaque_fragment>",
          /* glsl */ `
          {
            float sun = dot(geometryNormal, directLight.direction);
            if (sun > 0.0 && directLight.color.g > 0.01) {
              vec3 middle = normalize(directLight.direction + geometryViewDir);
              float rough = clamp(grain.a, 0.2, 1.0);
              float a2 = rough * rough * rough * rough;
              float nh = dot(geometryNormal, middle);
              float lh = dot(directLight.direction, middle);
              float d = nh * nh * (a2 - 1.0) + 1.0;
              outgoingLight += directLight.color * 0.04 * sun * min(a2 / (d * d * max(0.1, lh * lh) * (rough * 12.0 + 6.0)), 8.0);
            }
          }
          #include <opaque_fragment>`,
        );
    },
  });

/** Everything green, with sand and rock. Its colour is in its points; here it gets blades, and lighter and dryer places. */
export const greenSurface = (contact: Contact) =>
  lit(new MeshLambertMaterial({ vertexColors: true }), "outside", {
    name: "green",
    more(shader) {
      prepare(shader, contact);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <alphamap_fragment>",
          /* glsl */ `
          vec4 grain = texture(uGrains, vec3(vOn, ${GRAIN_NAMES.indexOf("grass")}.0));
          float dry = clamp(broad() * 2.4 - 0.7, 0.0, 1.0);
          // Sand is the only ground that is more red than green. It has fine grains instead of blades, and soft ripples.
          float sandy = smoothstep(0.03, 0.1, diffuseColor.r - diffuseColor.g);
          vec3 blades = grain.r * 2.0 * mix(vec3(0.8, 0.92, 0.82), vec3(1.2, 1.08, 1.0), dry);
          vec4 fine = texture(uGrains, vec3(vPlace * 0.42, ${GRAIN_NAMES.indexOf("plaster")}.0));
          vec4 ripples = texture(uGrains, vec3(vPlace * vec2(0.05, 0.13), ${GRAIN_NAMES.indexOf("concrete")}.0));
          diffuseColor.rgb *= mix(blades, vec3((0.55 + 0.45 * fine.r * 2.0) * (0.84 + 0.32 * ripples.r)), sandy);
          grain.gb = mix(grain.gb, 0.5 + (ripples.gb - 0.5) * 0.9 + (fine.gb - 0.5) * 0.5, sandy);`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          /* glsl */ `
          vec2 lean = (grain.gb * 2.0 - 1.0) * 0.8;
          normal = normalize(normal + mat3(viewMatrix) * vec3(lean.x, 0.0, -lean.y));`,
        );
    },
  });
