import {
  ClampToEdgeWrapping,
  Color,
  DataTexture,
  DepthTexture,
  HalfFloatType,
  LessEqualCompare,
  LinearFilter,
  Matrix4,
  RedFormat,
  RGBAFormat,
  ShaderChunk,
  UnsignedIntType,
  Vector3,
  WebGLRenderTarget,
  type Material,
} from "three";
import { PICTURE } from "@/sim/sky/sky";

// What every surface in the open needs from the sky. There is one set of these values for the whole city, and
// all programs read it.

/** One picture of all shadows of the city. It is made again when the sun has moved. */
export const FAR_SHADOW = { size: 2048, reach: 292 };

function createAir() {
  const picture = new DataTexture(
    new Uint16Array(PICTURE.width * PICTURE.height * 4),
    PICTURE.width,
    PICTURE.height,
    RGBAFormat,
    HalfFloatType,
  );
  picture.minFilter = picture.magFilter = LinearFilter;
  picture.wrapS = picture.wrapT = ClampToEdgeWrapping;

  const depth = new DepthTexture(FAR_SHADOW.size, FAR_SHADOW.size, UnsignedIntType);
  depth.compareFunction = LessEqualCompare;
  depth.minFilter = depth.magFilter = LinearFilter;
  const shadow = new WebGLRenderTarget(FAR_SHADOW.size, FAR_SHADOW.size, {
    format: RedFormat,
    depthTexture: depth,
    generateMipmaps: false,
  });

  return {
    shadow,
    picture,
    /** Something that throws a far shadow came or went. */
    changed: true,
    /** The same for something that stands in a room, and throws only fine shadows. */
    stands: true,
    uniforms: {
      uSky: { value: picture },
      uSun: { value: new Vector3(0, 1, 0) },
      /** From 0 by day to 1 by night. */
      uNight: { value: 0 },
      uLamp: { value: new Color("#ffcf8a") },
      /** 0 where there is no city, for the developer pages. */
      uOpen: { value: 0 },
      uFarShadow: { value: depth },
      uFarMatrix: { value: new Matrix4() },
      /** The headlights of the car in which the visitor sits: how strong, from where, and to where. */
      uBeam: { value: 0 },
      uBeamAt: { value: new Vector3() },
      uBeamTo: { value: new Vector3(0, 0, 1) },
      /** For what is not lit by Three.js: the light of the sky, that of the sun or the moon, and where it is. */
      uAbove: { value: new Vector3() },
      uSunlight: { value: new Vector3() },
      uLight: { value: new Vector3(0, 1, 0) },
      /** The light of the sky outside and that of the lamps inside, each as a difference to the light here. */
      uOutAbove: { value: new Vector3() },
      uOutBelow: { value: new Vector3() },
      uInAbove: { value: new Vector3() },
      uInBelow: { value: new Vector3() },
    },
  };
}
export const air = createAir();

/** The colour of the sky in a direction, as the screen shows it. */
export const SKY = /* glsl */ `
uniform sampler2D uSky;
uniform vec3 uSun;
vec3 skyAt(vec3 to) {
  float turn = acos(clamp(dot(normalize(to.xz + 1e-5), normalize(uSun.xz + 1e-5)), -1.0, 1.0)) / 3.14159265;
  float high = sqrt(asin(clamp(to.y, 0.0, 1.0)) / 1.5707963);
  vec2 size = vec2(${PICTURE.width.toFixed(1)}, ${PICTURE.height.toFixed(1)});
  return texture2D(uSky, (vec2(turn, high) * (size - 1.0) + 0.5) / size).rgb;
}
`;

/** The light in the open for programs of our own: water, mist, smoke. They need the values of `air.uniforms`. */
export const OPEN_LIGHT = /* glsl */ `
  ${SKY}
  uniform float uNight; uniform vec3 uAbove; uniform vec3 uSunlight; uniform vec3 uLight;
  uniform highp sampler2DShadow uFarShadow; uniform float uOpen;
  /** How a white thing looks, as the screen shows it. */
  vec3 lit(vec3 colour, float facing, float sun) {
    vec3 light = colour * (uAbove * 0.85 + uSunlight * facing * sun) / 3.14159265;
    return linearToOutputTexel(vec4(toneMapping(light), 1.0)).rgb;
  }
  float sunAt(vec3 far) {
    if (uOpen < 0.5 || any(greaterThan(abs(far - 0.5), vec3(0.499)))) return 1.0;
    float by = 0.8 / ${FAR_SHADOW.size.toFixed(1)};
    return (texture(uFarShadow, far + vec3(-by, by, 0.0)) + texture(uFarShadow, far + vec3(by, -by, 0.0))) * 0.5;
  }
  vec3 haze(vec3 colour, vec3 toward, float away) {
    float part = smoothstep(90.0, 560.0, away);
    return mix(colour, skyAt(vec3(toward.x, max(toward.y, 0.012), toward.z)), part);
  }
`;

const SHADOW = /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
uniform highp sampler2DShadow uFarShadow;
varying vec3 vFar;
float farShadow() {
  if (any(greaterThan(abs(vFar - 0.5), vec3(0.499)))) return 1.0;
  // Each of them is already the middle of four points, so two are soft enough for this distance.
  float by = 0.8 / ${FAR_SHADOW.size.toFixed(1)};
  return (texture(uFarShadow, vFar + vec3(-by, by, 0.0)) + texture(uFarShadow, vFar + vec3(by, -by, 0.0))) * 0.5;
}
/** Near the visitor the fine shadows, and further away those of the whole city. */
float bothShadows(float near, vec3 at) {
  float edge = max(abs(at.x - 0.5), abs(at.y - 0.5)) * 2.0;
  if (uOpen < 0.5 || edge < 0.84) return near;
  float far = farShadow();
  return edge > 1.0 ? far : mix(near, far, smoothstep(0.84, 1.0, edge));
}
#endif
`;

/** Two headlights that are seen as one: a wide light that ends softly to all sides. */
const BEAM = /* glsl */ `
uniform float uBeam; uniform vec3 uBeamAt; uniform vec3 uBeamTo;
vec3 beam(vec3 at, vec3 faces) {
  vec3 from = at - uBeamAt;
  float far = length(from);
  if (far > 46.0) return vec3(0.0);
  vec3 way = from / max(far, 0.01);
  float wide = smoothstep(0.72, 0.97, dot(way, uBeamTo));
  float meets = max(0.22, -dot((viewMatrix * vec4(way, 0.0)).xyz, faces));
  return vec3(1.0, 0.96, 0.88) * uBeam * wide * meets * 7.0 * smoothstep(46.0, 14.0, far) / (1.0 + far * far * 0.006);
}
`;

/** The place in Three.js where the shadow of the sun is asked for. */
const ASKS =
  /\( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap\[ i \][^;]*?\)) : 1\.0;/;
const LIGHTS = (() => {
  const found = ShaderChunk.lights_fragment_begin.match(ASKS);
  if (!found) throw new Error("Three.js asks for shadows in another way now: look at air.ts");
  return ShaderChunk.lights_fragment_begin.replace(
    ASKS,
    `( directLight.visible && receiveShadow ) ? bothShadows( ${found[1]}, vDirectionalShadowCoord[ i ].xyz ) : 1.0;`,
  );
})();

/**
 * Where a surface is. `outside` it has the light and the haze of the sky, also while the visitor is in a room.
 * `inside` it has the light of the lamps, also for somebody who looks in from a dark street.
 */
export type Where = "outside" | "inside";

type Shader = Parameters<Material["onBeforeCompile"]>[0];

/** Gives a surface the light of its place. */
export function lit<M extends Material>(
  material: M,
  where: Where,
  {
    name = "",
    more,
    clear = false,
    hasRooms = false,
  }: {
    /** Surfaces with another program need another name. */
    name?: string;
    /** Changes the program further. */
    more?: (shader: Shader) => void;
    /** The fourth number of its colour says how much can be seen through it, and not how much it shines. */
    clear?: boolean;
    /** An outside whose points say with `room` that they look into a room: they have the light of its lamps. */
    hasRooms?: boolean;
  } = {},
): M {
  const isOut = where === "outside";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, air.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        ${isOut ? "uniform mat4 uFarMatrix; varying vec3 vFar; varying vec3 vToward;" : ""}
        ${hasRooms ? "attribute float room; varying float vRoom;" : ""}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>${hasRooms ? "\nvRoom = room;" : ""}`,
      )
      .replace(
        "#include <shadowmap_vertex>",
        `#include <shadowmap_vertex>
        ${
          isOut
            ? `vec4 farPlace = modelMatrix * vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
        farPlace = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        #endif
        #ifdef USE_BATCHING
        farPlace = modelMatrix * batchingMatrix * vec4(transformed, 1.0);
        #endif
        vToward = farPlace.xyz - cameraPosition;
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        vFar = (uFarMatrix * vec4(farPlace.xyz + shadowWorldNormal * 0.35, 1.0)).xyz;
        #endif`
            : ""
        }`,
      );
    const [above, below] = hasRooms
      ? ["mix(uOutAbove, uInAbove, vRoom)", "mix(uOutBelow, uInBelow, vRoom)"]
      : isOut
        ? ["uOutAbove", "uOutBelow"]
        : ["uInAbove", "uInBelow"];
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uNight; uniform vec3 uLamp;
        uniform vec3 uOutAbove; uniform vec3 uOutBelow; uniform vec3 uInAbove; uniform vec3 uInBelow;
        ${hasRooms ? "varying float vRoom;" : ""}
        ${isOut ? `uniform float uOpen; varying vec3 vToward; ${SKY} ${BEAM}` : ""}`,
      )
      .replace(
        "#include <shadowmap_pars_fragment>",
        `#include <shadowmap_pars_fragment>\n${isOut ? SHADOW : ""}`,
      )
      .replace(
        "#include <lights_fragment_begin>",
        isOut ? LIGHTS : "#include <lights_fragment_begin>",
      )
      .replace(
        "#include <lights_fragment_end>",
        `#if NUM_HEMI_LIGHTS > 0
        irradiance += mix(${below}, ${above}, 0.5 * dot(geometryNormal, hemisphereLights[ 0 ].direction) + 0.5);
        ${isOut ? "if (uBeam > 0.0) irradiance += beam(vToward + cameraPosition, geometryNormal);" : ""}
        #endif
        #include <lights_fragment_end>`,
      )
      .replace(
        "#include <opaque_fragment>",
        // In the dark the eyes see hardly any colours.
        `${
          isOut
            ? `outgoingLight = mix(outgoingLight, dot(outgoingLight, vec3(0.3, 0.5, 0.2)) * vec3(0.92, 1.0, 1.22),
          uNight * 0.45 ${hasRooms ? "* (1.0 - vRoom)" : ""} * (1.0 - smoothstep(0.05, 0.45, max(outgoingLight.r, outgoingLight.g))));`
            : ""
        }
        #include <opaque_fragment>`,
      )
      // What shines at night says so in the fourth number of its colour.
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        #if defined( USE_COLOR_ALPHA ) && ${clear ? 0 : 1}
        float shines = (1.0 - vColor.a) * uNight;
        diffuseColor.a = opacity;
        totalEmissiveRadiance += uLamp * shines * 1.15;
        diffuseColor.rgb *= 1.0 - shines * 0.7;
        #endif`,
      );
    if (isOut) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <fog_fragment>",
        `#ifdef USE_FOG
        float haze = smoothstep(fogNear, fogFar, vFogDepth);
        if (haze > 0.0) {
          vec3 to = normalize(vToward);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uOpen > 0.5 ? skyAt(vec3(to.x, max(to.y, 0.012), to.z)) : fogColor, haze);
        }
        #endif`,
      );
    }
    more?.(shader);
  };
  material.customProgramCacheKey = () => `${where} ${name} ${clear} ${hasRooms}`;
  return material;
}
