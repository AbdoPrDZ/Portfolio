import {
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  type Material,
  type Texture,
} from "three";
import { fineGlass, fineSurface, fineWindows } from "./materials/fine";
import { objectPicture } from "./pictures";
import { lit, type Where } from "./sky/air";
import type { Skin } from "./skins/base";

export type Surface =
  "matte" | "walls" | "outer" | "windows" | "airy" | "satin" | "clear" | "glass" | "glow";

/**
 * What is solid is drawn in this order, from what is usually near to what is far. The graphics card then does not
 * work on ground and walls that something hides. People, doors and exhibits come before all of these, with 0.
 */
export const ORDER = {
  inside: 1,
  shell: 2,
  street: 3,
  paved: 4,
  meadow: 5,
  distant: 6,
  sky: 7,
} as const;

/** In metres from the camera: nearer than `gone` nothing is left, and from `whole` on nothing is missing. */
const OPENS = { gone: 1.6, whole: 4 };

/**
 * Leaves out more and more points near the camera, so a tree between the camera and the visitor hides nobody. The
 * points are left out in a fine pattern: nothing has to be mixed or sorted.
 */
export const opens = (fragmentShader: string) =>
  fragmentShader.replace(
    "#include <clipping_planes_fragment>",
    `#include <clipping_planes_fragment>
      {
        float part = smoothstep(${OPENS.gone.toFixed(1)}, ${OPENS.whole.toFixed(1)}, length(vViewPosition));
        float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        if (part < 1.0 && grain >= part) discard;
      }`,
  );
const airy = (material: MeshLambertMaterial) =>
  lit(material, "outside", {
    name: "airy",
    more(shader) {
      shader.fragmentShader = opens(shader.fragmentShader);
    },
  });

/** Dark windows that become clear. Each building has its own, because each fades by itself. */
export const veilSurface = () =>
  lit(new MeshLambertMaterial({ vertexColors: true, transparent: true }), "outside");

/** A picture on a wall or a post. Outside it has a lamp of its own at night, and inside a soft light behind it. */
export const signSurface = (map: Texture, where: Where) =>
  lit(new MeshLambertMaterial({ map }), where, {
    name: "sign",
    more(shader) {
      const shines = where === "inside" ? "0.42" : "uNight * 0.8";
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `totalEmissiveRadiance += diffuseColor.rgb * ${shines};`,
      );
    },
  });

/** The blocks far away: rows of windows by day, and light behind some of them at night. */
export const distantSurface = () =>
  lit(new MeshLambertMaterial({ vertexColors: true }), "outside", {
    name: "distant",
    more(shader) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `{
          vec3 at = vToward + cameraPosition;
          vec3 wall = normalize(cross(dFdx(vToward), dFdy(vToward)));
          if (abs(wall.y) < 0.5) {
            vec2 on = vec2(dot(at.xz, normalize(vec2(-wall.z, wall.x))) / 3.4, at.y / 3.6);
            vec2 room = floor(on);
            vec2 from = abs(fract(on) - 0.5);
            vec2 soft = fwidth(on) * 0.75;
            float window = (1.0 - smoothstep(0.46 - soft.x, 0.46 + soft.x, from.x))
              * (1.0 - smoothstep(0.27 - soft.y, 0.27 + soft.y, from.y));
            float chance = fract(sin(dot(room + floor(at.xz / 40.0), vec2(12.9898, 78.233))) * 43758.5453);
            diffuseColor.rgb *= 1.0 - window * 0.3;
            totalEmissiveRadiance += uLamp * window * step(0.66, chance) * uNight * (0.35 + 0.5 * fract(chance * 37.0));
          }
        }`,
      );
    },
  });

/**
 * How things shine. The colours are in the points of a shape, so these few are enough for the whole city, and
 * everything with the same one can be drawn together.
 */
function create({ surfaces, isFine }: Skin): Record<Surface, Material> {
  const look = { vertexColors: true } as const;
  // Whatever has no place in this picture gets its white corner, and so its plain colour.
  const { texture: map } = objectPicture();
  const matte = lit(new MeshLambertMaterial({ ...look, map }), "inside");
  const outer = isFine
    ? fineSurface("outside")
    : lit(new MeshLambertMaterial(look), "outside", { name: "outer", hasRooms: true });
  const clear = lit(
    new MeshStandardMaterial({
      ...look,
      roughness: surfaces.clear,
      transparent: true,
      depthWrite: false,
    }),
    "inside",
    { clear: true },
  );
  return {
    /** Walls, floors and objects in rooms. They do not shine at all, which costs half as much as a little. */
    matte,
    /** The walls and floors alone. In a fine skin they are stone, wood and metal. */
    walls: isFine ? fineSurface("inside") : matte,
    /** The same for the outside of buildings, whose walls have an inner side too. */
    outer,
    /** Its windows while nobody can look in. */
    windows: isFine ? fineWindows() : outer,
    /** The same for trees and what stands around them. It opens before the camera. */
    airy: airy(new MeshLambertMaterial({ ...look, map })),
    /** Smooth things: metal, painted wood, plastic. */
    satin: lit(new MeshStandardMaterial({ ...look, roughness: surfaces.satin }), "inside"),
    /** What can be seen through, as much as its points say. */
    clear,
    /** The glass of a building. */
    glass: isFine ? fineGlass() : clear,
    /** What gives light. */
    glow: new MeshBasicMaterial({ ...look, toneMapped: false }),
  };
}

type Surfaces = ReturnType<typeof create>;

const known = new WeakMap<Skin, { single: Surfaces; many: Surfaces }>();

/**
 * The surfaces of a skin. There is a second set for shapes that are drawn many times: a material that is used for
 * both would have to be prepared again each time it changes from one to the other.
 */
export function surfacesOf(skin: Skin, kind: "single" | "many" = "single") {
  const found = known.get(skin) ?? { single: create(skin), many: create(skin) };
  known.set(skin, found);
  return found[kind];
}
