import {
  ClampToEdgeWrapping,
  Color,
  DataArrayTexture,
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
  Vector4,
  WebGLRenderTarget,
  type Material,
} from "three";
import type { PlacedBuilding } from "@/sim/levels/level";
import { PICTURE } from "@/sim/sky/sky";
import type { RoomLight } from "@/scene/materials/room-light";

// What every surface in the open needs from the sky. There is one set of these values for the whole city, and
// all programs read it.

/** One picture of all shadows of the city. It is made again when the sun has moved. */
export const FAR_SHADOW = { size: 2048, reach: 292 };

function createAir() {
  // Until there is a building with a light of its own, this one says nothing.
  const room = new DataArrayTexture(new Uint8Array(4), 1, 1, 1);
  room.minFilter = room.magFilter = LinearFilter;
  room.needsUpdate = true;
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
    /** The building whose rooms have a light of their own. */
    rooms: null as (PlacedBuilding & { light: RoomLight }) | null,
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
      /** The headlights of the car in which the visitor sits: how strong, from the middle between them, and to where. */
      uBeam: { value: 0 },
      uBeamAt: { value: new Vector3() },
      uBeamTo: { value: new Vector3(0, 0, 1) },
      /** From the middle between its two lamps to the left one. */
      uBeamSide: { value: new Vector3(0.7, 0, 0) },
      /**
       * Its brake lights, the flames of its boost, 1 while somebody drives, and from 0 to 1 how much of the highest
       * speed there is. They come from the middle of its rear.
       */
      uTail: { value: new Vector4() },
      uTailAt: { value: new Vector3() },
      /** For what is not lit by Three.js: the light of the sky, that of the sun or the moon, and where it is. */
      uAbove: { value: new Vector3() },
      uSunlight: { value: new Vector3() },
      uLight: { value: new Vector3(0, 1, 0) },
      /** The light of the sky outside and that of the lamps inside, each as a difference to the light here. */
      uOutAbove: { value: new Vector3() },
      uOutBelow: { value: new Vector3() },
      uInAbove: { value: new Vector3() },
      uInBelow: { value: new Vector3() },
      /** The soft light in the rooms of one building: see `materials/room-light.ts`. */
      uRoom: { value: room },
      uRoomTo: { value: new Matrix4() },
      /** Its width and depth, and the height of its ground floor and of the floors above. */
      uRoomSize: { value: new Vector4(1, 1, 1, 1) },
      /** The light of the lamps in the rooms. */
      uLamps: { value: new Vector3(2.5, 2.5, 2.4) },
      /** How many floors it has: 0 while there is no such building. */
      uRooms: { value: 0 },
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

/**
 * The two headlights of the car. Each one is an oval that is brightest under its middle and ends at the height of the
 * lamps, as low beams do. Near the car they are two, and further ahead they become one.
 */
const BEAM = /* glsl */ `
uniform vec4 uTail; uniform vec3 uTailAt;
uniform float uBeam; uniform vec3 uBeamAt; uniform vec3 uBeamTo; uniform vec3 uBeamSide;
vec3 beam(vec3 at, vec3 faces) {
  vec3 middle = at - uBeamAt;
  float ahead = dot(middle, uBeamTo);
  if (ahead < 0.05 || ahead > 46.0) return vec3(0.0);
  vec3 side = normalize(uBeamSide);
  vec3 up = cross(uBeamTo, side);
  float light = 0.0;
  for (float lamp = -1.0; lamp < 2.0; lamp += 2.0) {
    vec3 from = middle - uBeamSide * lamp;
    float far = length(from);
    // To the side and up, for each metre ahead. Each lamp looks a little to its own side.
    vec2 way = vec2(dot(from, side) - ahead * 0.06 * lamp, dot(from, up)) / ahead;
    float oval = exp(-way.x * way.x * 24.0) * smoothstep(-0.95, -0.12, way.y) * (1.0 - smoothstep(-0.012, 0.05, way.y));
    float meets = max(0.22, -dot((viewMatrix * vec4(from / far, 0.0)).xyz, faces));
    light += oval * meets * smoothstep(46.0, 14.0, far) / (1.0 + far * far * 0.006);
  }
  return vec3(1.0, 0.96, 0.88) * uBeam * light * 13.0;
}
float glow(vec3 from, vec3 faces) {
  float far = dot(from, from);
  return max(0.22, -dot((viewMatrix * vec4(from / sqrt(far + 0.01), 0.0)).xyz, faces)) / (0.3 + far);
}
/** What the brake lights and the flames of a boost give to the street and to everything else behind the car. */
vec3 tail(vec3 at, vec3 faces) {
  vec3 middle = at - uTailAt;
  if (dot(middle, middle) > 150.0) return vec3(0.0);
  float behind = 1.0 - smoothstep(-0.35, 0.3, dot(middle, uBeamTo));
  vec3 light = vec3(0.0);
  vec3 flames = mix(vec3(0.16, 0.42, 1.0), vec3(1.0, 0.36, 0.05), uTail.w);
  for (float lamp = -1.0; lamp < 2.0; lamp += 2.0) {
    vec3 from = middle - uBeamSide * lamp * 0.85;
    light += vec3(1.0, 0.05, 0.025) * uTail.x * behind * glow(from - vec3(0.0, 0.85, 0.0), faces);
    light += flames * uTail.y * glow(from - vec3(0.0, 0.34, 0.0) + uBeamTo * 0.4, faces);
  }
  return light;
}
`;

/** The soft light of the rooms: what lamps and windows give at a place, and how much stands around it. */
export const ROOM = /* glsl */ `
uniform mediump sampler2DArray uRoom; uniform vec4 uRoomSize; uniform float uRooms; uniform vec3 uAbove;
varying vec3 vRoomAt;
/** The floor, the height over it, and the height of the ceiling. */
vec3 storey(float y) {
  if (y < uRoomSize.z - 0.15) return vec3(0.0, y, uRoomSize.z - 0.3);
  float up = (y - uRoomSize.z + 0.15) / uRoomSize.w;
  return vec3(1.0 + floor(up), fract(up) * uRoomSize.w - 0.15, uRoomSize.w - 0.3);
}
bool isInRoom(vec3 at) {
  return uRooms > 0.5 && all(lessThan(abs(at.xz), uRoomSize.xy * 0.5 + 0.05)) && at.y > -0.2 && at.y < uRoomSize.z + uRoomSize.w * (uRooms - 1.0);
}
vec4 roomLight(vec3 at, float floorOf) {
  return textureLod(uRoom, vec3(at.xz / uRoomSize.xy + 0.5, floorOf), 0.0);
}
/** Changes the even light of a room into that of this place. \`up\` is how much the surface looks up. */
vec3 inPlace(vec3 even, float up) {
  if (!isInRoom(vRoomAt)) return even;
  vec3 s = storey(vRoomAt.y);
  vec4 here = roomLight(vRoomAt, s.x);
  vec2 far = clamp(vec2(1.0) - vec2(s.y, s.z - s.y) * vec2(1.6, 1.1), 0.0, 1.0);
  far *= far;
  float foot = 1.0 - (1.0 - here.b) * 0.85 * far.x * (0.5 + 0.5 * up);
  // Corners between walls and ceilings are darker than the middle of a wall.
  float corner = 1.0 - (0.2 * far.x + 0.24 * far.y) * (1.0 - abs(up));
  return (even * (0.3 + 0.95 * here.r) + uAbove * (here.g * (0.62 + 0.38 * up))) * (foot * corner);
}
`;

/** The place in Three.js where the shadow of the sun is asked for. */
const ASKS =
  /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]*?\) : 1\.0;/;

/**
 * The fine shadows. Three.js takes five points of their picture, each at an angle that it works out anew. Four fixed
 * ones are as soft, have no noise, and cost much less.
 */
const SOFT = /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
float softShadow(highp sampler2DShadow map, vec2 size, float bias, vec4 at) {
  if (any(greaterThan(abs(at.xyz - 0.5), vec3(0.5)))) return 1.0;
  vec2 by = 1.05 / size;
  float z = at.z + bias;
  return 0.25 * (texture(map, vec3(at.xy + by * vec2(-0.4, 1.0), z)) + texture(map, vec3(at.xy + by * vec2(1.0, 0.4), z))
    + texture(map, vec3(at.xy + by * vec2(0.4, -1.0), z)) + texture(map, vec3(at.xy + by * vec2(-1.0, -0.4), z)));
}
#endif
`;

/** What faces away from the sun needs no shadow. Leaves do: the light shines through them. */
const lightsOf = (isOut: boolean, isThin: boolean) => {
  const { lights_fragment_begin: code } = ShaderChunk;
  if (!ASKS.test(code)) {
    throw new Error("Three.js asks for shadows in another way now: look at air.ts");
  }
  const near =
    "softShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, vDirectionalShadowCoord[ i ] )";
  return code.replace(
    ASKS,
    `if ( directLight.visible && receiveShadow ${isThin ? "" : "&& dot( geometryNormal, directLight.direction ) > 0.0"} ) {
      directLight.color *= ${isOut ? `bothShadows( ${near}, vDirectionalShadowCoord[ i ].xyz )` : near};
    }`,
  );
};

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
    isThin = false,
  }: {
    /** Surfaces with another program need another name. */
    name?: string;
    /** Changes the program further. */
    more?: (shader: Shader) => void;
    /** The fourth number of its colour says how much can be seen through it, and not how much it shines. */
    clear?: boolean;
    /** Light shines through it. */
    isThin?: boolean;
    /** An outside whose points say with `room` that they look into a room: they have the light of its lamps. */
    hasRooms?: boolean;
  } = {},
): M {
  const isOut = where === "outside";
  const hasLight = !isOut || hasRooms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, air.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        ${isOut ? "uniform mat4 uFarMatrix; varying vec3 vFar; varying vec3 vToward;" : ""}
        ${hasRooms ? "attribute float room; varying float vRoom;" : ""}
        ${hasLight ? "uniform mat4 uRoomTo; varying vec3 vRoomAt;" : ""}`,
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
        }
        ${
          hasLight
            ? `vec4 roomPlace = modelMatrix * vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
        roomPlace = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        #endif
        vRoomAt = (uRoomTo * roomPlace).xyz;
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        // A little before the wall, not in it.
        vRoomAt += mat3(uRoomTo) * shadowWorldNormal * 0.2;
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
        ${hasLight ? ROOM : ""}
        ${isOut ? `uniform float uOpen; varying vec3 vToward; ${SKY} ${BEAM}` : ""}`,
      )
      .replace(
        "#include <shadowmap_pars_fragment>",
        `#include <shadowmap_pars_fragment>\n${SOFT}${isOut ? SHADOW : ""}`,
      )
      .replace("#include <lights_fragment_begin>", lightsOf(isOut, isThin))
      .replace(
        "#include <lights_fragment_end>",
        `#if NUM_HEMI_LIGHTS > 0
        float upward = dot(geometryNormal, hemisphereLights[ 0 ].direction);
        irradiance += mix(${below}, ${above}, 0.5 * upward + 0.5);
        ${hasRooms ? "if (vRoom > 0.5) irradiance = inPlace(irradiance, upward);" : hasLight ? "irradiance = inPlace(irradiance, upward);" : ""}
        ${
          isOut
            ? `if (uBeam > 0.0) irradiance += beam(vToward + cameraPosition, geometryNormal);
        if (uTail.z > 0.5) irradiance += tail(vToward + cameraPosition, geometryNormal);`
            : ""
        }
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
  material.customProgramCacheKey = () => `${where} ${name} ${clear} ${hasRooms} ${isThin}`;
  return material;
}
