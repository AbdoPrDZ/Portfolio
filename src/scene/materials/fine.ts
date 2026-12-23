import { MeshLambertMaterial, type Material } from "three";
import { lit, SKY, type Where } from "@/scene/sky/air";
import { SPECIAL } from "./boxes";
import { grains } from "./grains";

// The fine surfaces: stone, wood, metal and glass that are more than a colour. One program has all of them, because a
// building is one draw call. Each point says which grain it has, how rough and how metallic it is, and how far it is
// from the edges of its side. The colour stays in the points, as everywhere.

type Shader = Parameters<Material["onBeforeCompile"]>[0];

const POINTS = /* glsl */ `
attribute vec4 make; attribute vec4 rim; attribute vec4 along;
varying vec4 vMake; varying vec4 vRim; varying vec2 vOn; varying vec3 vAlong;
`;

const COMMON = /* glsl */ `
uniform mediump sampler2DArray uGrains;
varying vec4 vMake; varying vec4 vRim; varying vec2 vOn; varying vec3 vAlong;

/** What the sky gives, as light and not as the screen shows it. Below the horizon there is ground and planting. */
vec3 outsideSeen(vec3 to, float rough) {
  vec3 sky = skyAt(vec3(to.x, max(to.y, 0.015), to.z));
  sky *= sky * (0.3 * sky + 0.7);
  float trees = 0.04 + 0.03 * sin(to.x * 7.0 + to.z * 5.0) + 0.02 * sin(to.x * 23.0 - to.z * 19.0);
  vec3 ground = uAbove * mix(vec3(0.055, 0.058, 0.05), vec3(0.018, 0.028, 0.014), smoothstep(-0.12, 0.0, to.y));
  return mix(ground, sky, smoothstep(trees - 0.012 - rough * 0.3, trees + 0.012 + rough * 0.3, to.y));
}
`;

/**
 * What a smooth floor or a pane shows of its room: the lamps in the ceiling, the walls, and the windows in them. Stone and
 * wood are never so smooth that somebody could tell trees from clouds in them, so `WINDOW` is only a light for them.
 */
const ROOM_SEEN = /* glsl */ `
uniform mat4 uRoomTo; uniform vec3 uLamps;
vec3 roomSeen(vec3 to) {
  vec3 look = mat3(uRoomTo) * to;
  vec3 s = storey(vRoomAt.y);
  float up = look.y > 0.0 ? (s.z - s.y) / max(look.y, 0.001) : s.y / max(-look.y, 0.001);
  vec2 wall = (uRoomSize.xy * 0.5 * sign(look.xz) - vRoomAt.xz) / (look.xz + sign(look.xz) * 0.0001);
  float side = min(wall.x, wall.y);
  vec4 there = roomLight(vRoomAt + look * min(up, side) * 0.98, s.x);
  // A floor is darker than a ceiling, and has no lamps.
  float isUp = step(0.0, look.y);
  vec3 seen = uLamps * ((0.1 + 0.04 * isUp) * (0.3 + there.r) + there.a * 0.9 * isUp) + uAbove * 0.055 * there.g;
  if (up >= side) {
    float high = s.y + look.y * side;
    float pane = clamp(high * 2.5 - 0.25, 0.0, 1.0) * clamp((s.z - 0.45 - high) * 3.3, 0.0, 1.0);
    // At a window there is much daylight. Where there is none, a wall is before it.
    seen = mix(uLamps * 0.12, WINDOW, pane * clamp(there.g * 4.0 - 0.3, 0.0, 1.0));
  }
  return seen;
}
`;

/** A room behind a window that nobody can enter: walls, a floor, a ceiling with lamps and some furniture. */
const BEHIND = /* glsl */ `
float chance(float seed) { return fract(sin(seed * 12.9898) * 43758.5453); }
vec3 behind(vec4 rim, vec3 look, float seed, float isLit, vec3 tint) {
  vec2 size = rim.xy + rim.zw;
  float deep = min(5.4, 2.6 + size.x);
  vec3 low = vec3(-0.35, -0.6, 0.0);
  vec3 high = vec3(size.x + 0.35, size.y + 0.55, deep);
  vec3 from = vec3(rim.xy, 0.0);
  vec3 safe = look + vec3(equal(look, vec3(0.0))) * 1e-4;
  vec3 far = (mix(low, high, step(0.0, safe)) - from) / safe;
  float way = min(min(far.x, far.y), far.z);
  vec3 at = from + safe * way;
  float day = exp(-at.z * 0.42);
  vec3 wallColour = mix(vec3(0.62, 0.6, 0.57), tint, 0.35);
  vec3 colour = wallColour;
  float lamp = 0.0;
  if (way == far.y) {
    if (safe.y > 0.0) {
      colour = vec3(0.7);
      vec2 tile = abs(fract(vec2(at.x / 1.5 + 0.5, at.z / 2.4 + 0.3)) - 0.5);
      lamp = (1.0 - smoothstep(0.045, 0.07, tile.x)) * (1.0 - smoothstep(0.36, 0.4, tile.y));
    } else {
      colour = vec3(0.26, 0.21, 0.165);
    }
  } else if (way == far.z) {
    // A wall with shelves, or a door to the next room.
    float shelf = step(0.45, chance(seed + 3.0));
    float board = smoothstep(0.42, 0.47, abs(fract(at.y / 0.42) - 0.5));
    float thing = step(0.42, chance(floor(at.x / 0.11) + floor(at.y / 0.42) * 17.0 + seed)) * step(fract(at.y / 0.42), 0.72);
    vec3 books = mix(vec3(0.24, 0.17, 0.12), mix(vec3(0.14, 0.2, 0.3), vec3(0.5, 0.42, 0.3), chance(floor(at.x / 0.11) + seed)), thing);
    colour = mix(colour, mix(books, vec3(0.34, 0.24, 0.16), board), shelf * step(at.y, 2.0));
  } else {
    colour *= 0.86;
  }
  // A desk with a screen stands before the back wall.
  float desk = (1.7 + chance(seed + 5.0) * 1.3) / safe.z;
  if (desk < way) {
    vec3 on = from + safe * desk;
    float place = fract(on.x / 1.9 + chance(seed + 7.0));
    float isDesk = step(on.y, 0.16) * step(-0.6, on.y) * step(0.1, place);
    float isScreen = step(0.2, on.y) * step(on.y, 0.62) * step(0.34, place) * step(place, 0.74);
    if (isDesk + isScreen > 0.0) {
      colour = mix(vec3(0.3, 0.22, 0.15), vec3(0.035, 0.045, 0.06), isScreen);
      at = on;
      day = exp(-at.z * 0.42);
      lamp = 0.0;
    }
  }
  vec3 light = uAbove * (0.05 + 0.42 * day) + uLamp * (0.16 + isLit * (1.0 + 1.5 * uNight));
  vec3 seen = colour * light * 0.318 + uLamp * lamp * (0.5 + isLit * 1.6);
  // Some have a blind that is partly down.
  float down = chance(seed + 11.0);
  down = down < 0.55 ? 0.0 : (down - 0.55) * 1.5;
  float blind = smoothstep(-0.01, 0.01, rim.y - size.y * (1.0 - down));
  vec3 cloth = vec3(0.6, 0.58, 0.54) * (uAbove * 0.3 + uLamp * isLit * (0.35 + uNight * 0.6)) * 0.318 * (0.86 + 0.14 * step(0.5, fract(rim.y / 0.05)));
  return mix(seen, cloth, blind * step(0.001, down));
}
`;

/** Reads the grain and puts it on the colour. It comes after the colour of the point. */
const GRAIN = /* glsl */ `
float layer = floor(vMake.x * 255.0 + 0.5);
bool isLight = layer == ${SPECIAL.light.toFixed(1)};
vec4 grain = texture(uGrains, vec3(vOn, min(layer, 200.0)));
if (isLight) grain = vec4(0.5);
diffuseColor.rgb *= grain.r * 2.0;
// Dark parts of wood and stone are also richer in colour.
diffuseColor.rgb = max(diffuseColor.rgb + (diffuseColor.rgb - dot(diffuseColor.rgb, vec3(0.33))) * (0.5 - grain.r) * 1.2, 0.0);
float rough = clamp(grain.a + vMake.y * 2.0 - 1.0, 0.05, 1.0);
float metal = vMake.z;
`;

/** Lets the surface lean as its grain says, and rounds its edges a little, so that they catch the light. */
const LEANS = /* glsl */ `
{
  float point = length(fwidth(vRim.xy)) * 0.7;
  if (point < 0.05 && layer < 200.0) {
    vec3 T = normalize(vAlong);
    vec3 B = cross(normal, T);
    bool isTurned = vMake.w > 0.501;
    vec2 lean = (grain.gb * 2.0 - 1.0) * (vMake.w * 255.0 - (isTurned ? 128.0 : 0.0)) * 0.01;
    if (isTurned) lean = vec2(-lean.y, lean.x);
    vec2 near = vec2(1.0) / vec2(max(0.014, point * 1.2));
    lean += (clamp(1.0 - vRim.zw * near, 0.0, 1.0) - clamp(1.0 - vRim.xy * near, 0.0, 1.0)) * 0.6;
    normal = normalize(normal + (T * lean.x + B * lean.y) * (1.0 - point * 20.0));
  }
}
`;

/** What smooth things mirror, and the light of the sun on them. `SEEN` is what there is to mirror at this place. */
const SHINE = /* glsl */ `
if (isLight) {
  outgoingLight = diffuseColor.rgb * 1.45;
} else {
  vec3 base = mix(vec3(0.04), diffuseColor.rgb, metal);
  float sun = dot(geometryNormal, directLight.direction);
  if (sun > 0.0 && directLight.color.g > 0.01) {
    vec3 middle = normalize(directLight.direction + geometryViewDir);
    float a2 = rough * rough * rough * rough;
    float nh = dot(geometryNormal, middle);
    float lh = dot(directLight.direction, middle);
    float d = nh * nh * (a2 - 1.0) + 1.0;
    outgoingLight += directLight.color * base * (sun * min(a2 / (d * d * max(0.1, lh * lh) * (rough * 12.0 + 6.0)), 12.0));
  }
  float away = 1.0 - clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
  away *= away * away * away;
  vec3 mirrors = (base + (1.0 - rough) * away) * max((1.0 - rough) * (1.0 - rough), metal * 0.8);
  // Most walls mirror so little that nobody sees it, and finding out what would cost much.
  if (max(mirrors.r, mirrors.g) > 0.014) {
    vec3 to = reflect(-geometryViewDir, geometryNormal) * mat3(viewMatrix);
    vec3 seen = SEEN;
    outgoingLight = outgoingLight * (1.0 - metal * 0.92) + seen * mirrors;
  }
}
`;

/** Windows that nobody can look through: the sky and the city before a room that is only painted. */
const PANE = /* glsl */ `
if (floor(vMake.x * 255.0 + 0.5) == ${SPECIAL.window.toFixed(1)}) {
  float facing = clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
  vec3 worldLook = -geometryViewDir * mat3(viewMatrix);
  vec3 worldNormal = geometryNormal * mat3(viewMatrix);
  vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), worldNormal));
  vec3 look = vec3(dot(worldLook, T), worldLook.y, max(-dot(worldLook, worldNormal), 0.02));
  // Each pane hangs a little differently, so what it mirrors breaks at its frame.
  float seed = floor(dot(vColor.rgb, vec3(997.0, 613.0, 331.0)));
  vec3 hangs = worldNormal + (T * (chance(seed) - 0.5) + vec3(0.0, chance(seed + 1.0) - 0.5, 0.0)) * 0.022;
  vec3 to = reflect(worldLook, normalize(hangs));
  float away = (1.0 - facing) * (1.0 - facing);
  float part = 0.09 + 0.91 * away * away * (1.0 - facing);
  vec3 mirror = outsideSeen(to, 0.02) + directLight.color * pow(max(dot(to, uSun), 0.0), 900.0) * 6.0;
  outgoingLight = behind(vRim, look, seed, 1.0 - vColor.a, vec3(0.5, 0.52, 0.55)) * vec3(0.8, 0.88, 0.9) * (1.0 - part) + mirror * part * 1.15;
}
`;

/** What there is to mirror: the room around it, or the sky and the city. */
const seenFrom = (where: Where) =>
  where === "outside"
    ? "vRoom > 0.5 && isInRoom(vRoomAt) ? roomSeen(to) : outsideSeen(to, rough)"
    : "isInRoom(vRoomAt) ? roomSeen(to) : uLamps * 0.14";

const WINDOW = {
  clear: "outsideSeen(to, 0.2)",
  soft: "uAbove * mix(0.05, 0.27, smoothstep(-0.02, 0.2, to.y))",
};

/** Everything that the programs of these surfaces have in common. */
function prepare(shader: Shader, where: Where, room: keyof typeof WINDOW | "none") {
  shader.uniforms.uGrains = { value: grains().texture };
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${POINTS}`)
    .replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvMake = make; vRim = rim; vOn = uv; vAlong = (viewMatrix * vec4(along.xyz, 0.0)).xyz;",
    );
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <lights_lambert_pars_fragment>",
    `#include <lights_lambert_pars_fragment>
    ${where === "inside" ? SKY : ""}${room === "none" ? `uniform vec3 uAbove;${COMMON}` : COMMON + ROOM_SEEN.replace("WINDOW", WINDOW[room])}`,
  );
}

/** The surface of everything solid that is made with `madeBoxes`. */
export function fineSurface(where: Where) {
  return lit(new MeshLambertMaterial({ vertexColors: true }), where, {
    name: "fine",
    hasRooms: where === "outside",
    more(shader) {
      prepare(shader, where, "soft");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <alphamap_fragment>", GRAIN)
        .replace("#include <normal_fragment_maps>", LEANS)
        .replace(
          "#include <opaque_fragment>",
          `${SHINE.replace("SEEN", seenFrom(where))}\n#include <opaque_fragment>`,
        );
    },
  });
}

/**
 * Windows with a room behind them, and the frames of closed doors. It has a program of its own: together with
 * everything that walls need, it would be too long for a small graphics card. `fades`: they can become clear.
 */
export function fineWindows({ fades = false } = {}) {
  const material = new MeshLambertMaterial({ vertexColors: true, transparent: fades });
  return lit(material, "outside", {
    name: "fine windows",
    more(shader) {
      prepare(shader, "outside", "none");
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", `${BEHIND}\nvoid main() {`)
        .replace("#include <opaque_fragment>", `${PANE}\n#include <opaque_fragment>`);
    },
  });
}

/**
 * Glass that can be looked through, also made with `madeBoxes`. From the street it mirrors the sky and the city, and
 * from a room it mirrors that room.
 */
export function fineGlass() {
  const material = new MeshLambertMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  return lit(material, "inside", {
    name: "fine glass",
    clear: true,
    more(shader) {
      prepare(shader, "inside", "clear");
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `{
          float facing = clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
          float away = (1.0 - facing) * (1.0 - facing);
          float part = 0.05 + 0.95 * away * away * (1.0 - facing);
          vec3 to = reflect(-geometryViewDir, geometryNormal) * mat3(viewMatrix);
          vec3 ahead = vRoomAt + mat3(uRoomTo) * to * 0.5;
          vec3 seen = isInRoom(ahead) ? roomSeen(to)
            : outsideSeen(to, 0.02) + directLight.color * pow(max(dot(to, uSun), 0.0), 900.0) * 6.0;
          float whole = 1.0 - (1.0 - diffuseColor.a) * (1.0 - part);
          outgoingLight = (outgoingLight * diffuseColor.a * (1.0 - part) + seen * part) / max(whole, 0.001);
          diffuseColor.a = whole;
        }
        #include <opaque_fragment>`,
      );
    },
  });
}
