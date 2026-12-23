import {
  Color,
  DataTexture,
  FloatType,
  MeshDepthMaterial,
  MeshStandardMaterial,
  RGBAFormat,
} from "three";
import { lit } from "@/scene/sky/air";

// The graphics card moves the inhabitants by itself. It has a table with a row for each moment of each movement, and
// in a row three numbers of four for each bone. Each inhabitant only says which rows it needs.

/** Bones that turn when somebody looks aside: how much of the turn each of them does. */
const TURNS = { neck: 4, head: 5 };

const empty = new DataTexture(new Float32Array(4), 1, 1, RGBAFormat, FloatType);
empty.needsUpdate = true;
/** Shared by both programs. The table comes with the file. */
export const table = { value: empty };

/** What the points and the inhabitants know, and how a point gets to its place. */
const BENDS = /* glsl */ `
uniform highp sampler2D uMoves;
/** Two bones, how much belongs to the first one, and what it is made of. */
attribute vec4 about;
/** Two rows of the movement and the way between them, and the row where the last movement ended. */
attribute vec4 pose;
/** How far it has left the last movement, the turn of its head, and how much of it is there. */
attribute vec4 more;
vec4 line(int x) {
  vec4 now = mix(texelFetch(uMoves, ivec2(x, int(pose.x)), 0), texelFetch(uMoves, ivec2(x, int(pose.y)), 0), pose.z);
  return more.x < 1.0 ? mix(texelFetch(uMoves, ivec2(x, int(pose.w)), 0), now, more.x) : now;
}
/** The first three rows of the matrix of a point, as the columns of this one. */
mat3x4 bones() {
  int a = int(about.x + 0.5) * 3;
  mat3x4 one = mat3x4(line(a), line(a + 1), line(a + 2));
  float own = about.z / 255.0;
  if (own > 0.995) return one;
  int b = int(about.y + 0.5) * 3;
  return one * own + mat3x4(line(b), line(b + 1), line(b + 2)) * (1.0 - own);
}
vec2 turned(vec2 xz) {
  vec2 part = vec2(about.z / 255.0, 1.0 - about.z / 255.0);
  vec2 head = vec2(equal(about.xy, vec2(${TURNS.head}.0)));
  vec2 neck = vec2(equal(about.xy, vec2(${TURNS.neck}.0)));
  float angle = more.y * (dot(head, part) + dot(neck, part) * 0.4);
  float s = sin(angle), c = cos(angle);
  return vec2(xz.x * c + xz.y * s, xz.y * c - xz.x * s);
}
`;

function createSurface() {
  const material = new MeshStandardMaterial({ roughness: 0.42, metalness: 0.05 });
  return lit(material, "outside", {
    name: "crowd",
    hasRooms: true,
    more(shader) {
      shader.uniforms.uMoves = table;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          ${BENDS}
          attribute vec3 second; varying vec3 vSecond; varying float vTone; varying vec2 vMore;`,
        )
        .replace(
          "#include <beginnormal_vertex>",
          `mat3x4 bend = bones();
          vec3 light = normal;
          light.xz = turned(light.xz);
          vec3 objectNormal = vec4(light, 0.0) * bend;
          vSecond = second; vTone = about.w; vMore = more.zw;`,
        )
        .replace(
          "#include <begin_vertex>",
          `vec3 transformed = position;
          transformed.xz = turned(transformed.xz);
          transformed = vec4(transformed, 1.0) * bend;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform vec3 uJoints; uniform vec3 uGlow; varying vec3 vSecond; varying float vTone; varying vec2 vMore;",
        )
        .replace(
          "#include <color_fragment>",
          `if (vMore.x < 1.0) {
            // It comes and goes as a pattern of points, which needs no order of drawing.
            float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
            if (grain >= vMore.x) discard;
          }
          #include <color_fragment>
          if (vTone > 2.5) {
            diffuseColor.rgb = uGlow * 0.2;
            totalEmissiveRadiance += uGlow * vMore.y;
          } else if (vTone > 1.5) {
            diffuseColor.rgb = uJoints;
          } else if (vTone > 0.5) diffuseColor.rgb = vSecond;`,
        )
        // The mechanics are dark metal, and the armour is polished.
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor = vTone > 1.5 ? 0.34 : 0.26;",
        )
        .replace(
          "#include <metalnessmap_fragment>",
          "float metalnessFactor = vTone > 1.5 && vTone < 2.5 ? 0.55 : 0.0;",
        );
      Object.assign(shader.uniforms, looks);
    },
  });
}

/** The colours that all of them have in common. */
export const looks = {
  uJoints: { value: new Color() },
  uGlow: { value: new Color() },
};

/** Its shadow moves like itself. */
function createShadow() {
  const material = new MeshDepthMaterial();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMoves = table;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${BENDS}`)
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = position;
        transformed.xz = turned(transformed.xz);
        transformed = more.z < 0.5 ? vec3(0.0, -2.0, 0.0) : vec4(transformed, 1.0) * bones();`,
      );
  };
  material.customProgramCacheKey = () => "crowd shadow";
  return material;
}

export const crowdSurface = createSurface();
export const crowdShadow = createShadow();
