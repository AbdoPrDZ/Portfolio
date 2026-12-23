"use client";

import { useEffect, useMemo } from "react";
import type { ExhibitContent } from "@/city/exhibits";
import { pages } from "@/content/pages";
import { words } from "@/content/words";
import type { Exhibit } from "@/sim/interaction/exhibits";
import type { Game } from "@/sim/game";
import { shapesGeometry, type Shape } from "@/scene/paint";
import type { Skin } from "@/scene/skins/base";
import { surfacesOf } from "@/scene/surfaces";
import type { Pen } from "./pen";

/** Every type of exhibit gets these. It stands around the zero point and looks toward +z. */
export type ExhibitProps = {
  exhibit: Exhibit;
  game: Game;
  skin: Skin;
  /** Changes whenever the state of the exhibit does, so it is drawn again. */
  version: number;
};

export const EDGE = 0.16;

/** "J-ERP, in development". Every exhibit says honestly what kind of work it is about. */
export function creditOf({ projects, limited }: ExhibitContent) {
  if (!projects.length || limited) return "";
  if (projects.length > 3) return projects.map(({ name }) => name).join(", ");
  return projects
    .map(({ name, maturity }) =>
      maturity ? `${name} (${pages.maturity[maturity].toLowerCase()})` : name,
    )
    .join(", ");
}

/** The plate that says what an exhibit is based on. It is the same on every board. */
export function plate(
  { rect, write, dot, colours, ctx }: Pen,
  content: ExhibitContent,
  y: number,
  x = EDGE,
) {
  const { name } = words.basis[content.basis];
  const h = 0.17;
  ctx.font = `600 0.09px ${getComputedStyle(document.body).fontFamily}`;
  const w = ctx.measureText(name).width + 0.3;
  rect({ x, y, w, h }, { stroke: colours.quiet, round: h / 2 });
  const look = {
    "real data": colours.good,
    recorded: colours.good,
    simulation: colours.accent,
    concept: colours.quiet,
  };
  dot(x + 0.12, y + h / 2, 0.035, { fill: look[content.basis] });
  write(name, { x: x + 0.2, y, w: w - 0.2, h }, { size: 0.09, weight: 600, middle: true });
  return w;
}

/**
 * Title, the project it is about, and the text, down to `bottom` at most. The answer is where the rest of the
 * board starts.
 */
export function heading(
  pen: Pen,
  content: ExhibitContent,
  {
    x = EDGE,
    y = 0.13,
    w,
    bottom,
    title = 0.5,
    text = true,
  }: { x?: number; y?: number; w: number; bottom: number; title?: number; text?: boolean },
) {
  const { write, colours } = pen;
  let at = y;
  at += write(content.title, { x, y: at, w, h: title }, { size: 0.21, weight: 700, min: 0.12 });
  const credit = creditOf(content);
  if (credit) {
    at += write(
      credit,
      { x, y: at, w, h: 0.26 },
      { size: 0.095, weight: 600, colour: colours.accent },
    );
  }
  if (content.text && text) {
    at += 0.03;
    at += write(
      content.text,
      { x, y: at, w, h: bottom - at },
      { size: 0.115, colour: colours.quiet },
    );
  }
  return at;
}

/**
 * The parts of an exhibit that change when somebody uses it, as one shape. It is made again for each change, so
 * nothing that moves in every picture belongs here.
 */
export function Changing({ shapes, skin }: { shapes: Shape[]; skin: Skin }) {
  const geometry = useMemo(() => shapesGeometry(shapes), [shapes]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  if (!shapes.length) return null;
  return <mesh geometry={geometry} material={surfacesOf(skin).satin} receiveShadow />;
}
