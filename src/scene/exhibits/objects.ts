import type { ExhibitObject } from "@/content/schema";
import type { Shape } from "@/scene/paint";
import type { Skin } from "@/scene/skins/base";
import { floatingCar } from "./car/parts";
import { cityModel } from "./cityModel";

type Colour = Exclude<keyof Skin["exhibits"], "board" | "text"> | "light" | "dark";
/** A simple shape with the name of its colour. The zero point is the middle of the top of the stand. */
type Part = Omit<Shape, "colour"> & { colour: Colour };

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/** The shapes of an object in the colours of a skin. */
export const shapesOf = (object: ExhibitObject, skin: Skin): Shape[] =>
  object === "city"
    ? cityModel(skin)
    : object === "car"
      ? floatingCar(skin.exhibits.glow)
      : painted(objects[object], skin);

const painted = (parts: Part[], { exhibits }: Skin): Shape[] =>
  parts.map(({ colour, ...shape }) => ({
    ...shape,
    colour:
      colour === "light" ? exhibits.board : colour === "dark" ? exhibits.text : exhibits[colour],
  }));

/** Objects that are made of simple shapes, so no file has to be loaded for them. */
const objects: Record<Exclude<ExhibitObject, "city" | "car">, Part[]> = {
  /** A desk computer whose network cable lies beside it. */
  computer: [
    { at: [0, 0.62, -0.1], size: [1.1, 0.68, 0.06], colour: "dark" },
    { at: [0, 0.62, -0.065], size: [1, 0.58, 0.01], colour: "glow" },
    { at: [0, 0.2, -0.12], size: [0.1, 0.24, 0.06], colour: "dark" },
    { at: [0, 0.03, -0.1], size: [0.46, 0.05, 0.3], colour: "dark" },
    { at: [-0.05, 0.03, 0.34], size: [0.8, 0.04, 0.24], colour: "light" },
    ...range(4).map((i): Part => ({
      at: [-0.05, 0.055, 0.255 + i * 0.055],
      size: [0.74, 0.02, 0.035],
      colour: "off",
    })),
    { at: [0.86, 0.42, -0.1], size: [0.32, 0.8, 0.62], colour: "light" },
    { at: [0.86, 0.7, 0.215], size: [0.22, 0.03, 0.01], colour: "off" },
    { is: "ball", at: [0.86, 0.58, 0.215], size: [0.05, 0.05, 0.02], colour: "good" },
    // The cable and its plug, which touch nothing.
    {
      is: "cylinder",
      at: [0.62, 0.03, 0.6],
      size: [0.03, 0.5, 0.03],
      colour: "accent",
      turn: [0, 0.4, Math.PI / 2],
    },
    { at: [0.36, 0.035, 0.7], size: [0.1, 0.05, 0.07], colour: "frame", turn: [0, 0.4, 0] },
  ],
  /** Building blocks, for the gallery of types. */
  blocks: [
    { at: [-0.45, 0.25, 0], size: [0.5, 0.5, 0.5], colour: "accent" },
    { at: [0.15, 0.25, 0.1], size: [0.5, 0.5, 0.5], colour: "glow" },
    { at: [-0.15, 0.75, 0.05], size: [0.5, 0.5, 0.5], colour: "light" },
    { is: "ball", at: [0.62, 0.2, 0.25], size: [0.4, 0.4, 0.4], colour: "good" },
    { is: "cylinder", at: [-0.15, 1.2, 0.05], size: [0.3, 0.4, 0.3], colour: "frame" },
  ],
};
