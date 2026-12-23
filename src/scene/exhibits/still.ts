import type { Show, ShowOf } from "@/content/schema";
import type { ExhibitPlace } from "@/sim/interaction/exhibits";
import { placed, type Shape } from "@/scene/paint";
import type { Skin } from "@/scene/skins/base";
import { circuitStill, isCircuit } from "./circuit";
import { shapesOf } from "./objects";

// What of an exhibit never moves and never changes: its slab, its stand, its track. These parts of all exhibits
// of a building are one shape that is always there. What is on a board is added when a visitor is near enough to
// read it, so each slab carries an empty board until then.

/** Boards on the wall: 2.5 m high, from 15 cm above the floor. */
export const HIGH = 2.5;
/** The slab stands this far before the back of an exhibit, and the board this far before the slab. */
export const BACK = 0.09;
export const AHEAD = 0.06;
/** The board of a track is above it, so neither hides the other. */
export const ABOVE = { h: 1.6, y: 1.88 };
export const TRACK = { y: 0.86, z: 0.3 };
/** A tall board beside a thing that stands free. */
export const TOTEM = { w: 1.6, h: 2.65, turn: -0.12 };
/** The round stand of an object: as large as the place beside the board allows. `x` is its middle. */
export const standOf = ({ width, depth }: Pick<ExhibitPlace, "width" | "depth">) => {
  const radius = Math.min(depth / 2 - 0.1, (width - 1.74) / 2);
  return { x: -width / 2 + radius + 0.07, radius, high: 0.5 };
};
export const LAYER = { x: -0.8, w: 1.6, h: 0.2, d: 1.3 };
export const PLATFORM = { z: 0.42, high: 0.18, deep: 0.56 };
/** The two versions of a comparison. */
export const SIDE = { h: 1.6, gap: 0.14 };
export const sideOf = (width: number, count: number) => {
  const w = (width - SIDE.gap * (count - 1)) / count;
  return { w, x: (i: number) => (i - (count - 1) / 2) * (w + SIDE.gap) };
};
export const totemAt = ({ width, depth }: ExhibitPlace) => ({
  x: width / 2 - TOTEM.w / 2 - 0.05,
  y: 0,
  z: -depth / 2 + 0.3,
});

/** These move also when nothing may be told, for example about a limited project. */
const PLAIN = new Set<string>(["flow-line", "checkpoint", "switchboard"]);

/** The type that an exhibit is shown as. */
export const typeOf = ({ content }: ExhibitPlace): Show["type"] =>
  content.show?.type ?? (PLAIN.has(content.type) ? (content.type as Show["type"]) : "story-wall");

/** The still parts of an exhibit, around its own zero point. */
export function stillOf(exhibit: ExhibitPlace, skin: Skin): Shape[] {
  const { width, depth, content } = exhibit;
  const { frame, stage, board } = skin.exhibits;
  const back = -depth / 2 + BACK;
  const slab = (w: number, z = back, h = 2.7, thick = 0.1): Shape => ({
    at: [0, h / 2, z],
    size: [w, h, thick],
    colour: frame,
  });
  /** An empty board on the front of a slab, just behind the place of the real one. */
  const empty = (w: number, h: number, y: number, front = back + 0.05): Shape => ({
    at: [0, y, front],
    size: [w, h, 0.006],
    colour: board,
  });
  const wall = [slab(width), empty(width - 0.1, HIGH, 0.15 + HIGH / 2)];
  const totem = () =>
    placed(
      [slab(TOTEM.w + 0.1, 0, 2.8), empty(TOTEM.w, TOTEM.h, 0.1 + TOTEM.h / 2, 0.05)],
      totemAt(exhibit),
      TOTEM.turn,
    );
  const track = (): Shape[] => [
    slab(width),
    empty(width - 0.1, ABOVE.h, ABOVE.y),
    { at: [0, 0.36, TRACK.z], size: [width - 0.3, 0.72, 0.56], colour: stage },
    { at: [0, 0.76, TRACK.z], size: [width - 0.2, 0.08, 0.66], colour: frame },
  ];
  switch (typeOf(exhibit)) {
    case "flow-line":
      if (isCircuit(exhibit)) {
        return [slab(width), empty(width - 0.1, ABOVE.h, ABOVE.y), ...circuitStill(exhibit, skin)];
      }
      return track();
    case "checkpoint":
      return [
        ...track(),
        ...[-0.31, 0.31].map((z): Shape => ({
          at: [0, TRACK.y + 0.22, TRACK.z + z],
          size: [0.1, 0.46, 0.06],
          colour: frame,
        })),
      ];
    case "switchboard":
      return [
        slab(width, -depth / 2 + 0.28, 2.7, 0.38),
        empty(width - 0.1, HIGH, 0.15 + HIGH / 2, -depth / 2 + 0.47),
      ];
    case "comparison": {
      const { sides } = content.show as ShowOf<"comparison">;
      const { w, x } = sideOf(width, sides.length);
      return [
        slab(width),
        empty(width - 0.1, 0.76, 2.28),
        ...sides.flatMap((_, i): Shape[] => [
          {
            at: [x(i), 0.17 + SIDE.h / 2, back + 0.095],
            size: [w, SIDE.h + 0.08, 0.08],
            colour: frame,
          },
          {
            at: [x(i), 0.17 + SIDE.h / 2, back + 0.134],
            size: [w - 0.1, SIDE.h - 0.02, 0.006],
            colour: board,
          },
        ]),
      ];
    }
    case "object-with-callouts": {
      const { object } = content.show as ShowOf<"object-with-callouts">;
      const { x, radius, high } = standOf(exhibit);
      const disc = (r: number, h: number, y: number, colour: string): Shape => ({
        is: "cylinder",
        at: [x, y, 0],
        size: [r * 2, h, r * 2],
        round: 48,
        colour,
      });
      return [
        disc(radius + 0.03, high, high / 2, stage),
        disc(radius - 0.03, 0.03, high + 0.01, frame),
        ...placed(shapesOf(object, skin), { x, y: high + 0.03, z: 0 }, 0),
        ...totem(),
      ];
    }
    case "layer-model":
      return [
        {
          at: [LAYER.x, 0.11, 0],
          size: [LAYER.w + 0.16, 0.22, LAYER.d + 0.16],
          colour: stage,
        },
        ...totem(),
      ];
    // It lies in the open, with the light of the sky, and has a floor of its own.
    case "autonomous-car":
      return [];
    case "module-install":
      return [
        ...wall,
        {
          at: [0, PLATFORM.high / 2, PLATFORM.z],
          size: [width - 1.5, PLATFORM.high, PLATFORM.deep],
          colour: stage,
        },
      ];
    default:
      return wall;
  }
}
