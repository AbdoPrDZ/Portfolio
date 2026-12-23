"use client";

import { useCallback, useMemo } from "react";
import type { ShowOf } from "@/content/schema";
import type { Shape } from "@/scene/paint";
import { Board } from "./Board";
import { Changing, EDGE, heading, plate, type ExhibitProps } from "./parts";
import type { Pen } from "./pen";
import { AHEAD, BACK, HIGH, SIDE, sideOf } from "./still";

/** Options to flip or combine, with a visible result. */
export function Switchboard(props: ExhibitProps) {
  const { exhibit, skin } = props;
  const { content, width, depth, machine } = exhibit;
  const show = content.show as ShowOf<"switchboard"> | undefined;
  const { on, pick } = machine;
  const count = on.length;
  const w = width - 0.1;
  const left = w * 0.43;
  const columns = count > 5 ? 2 : 1;
  const rows = Math.ceil(count / columns);
  const cell = {
    w: (w - left - EDGE - (columns - 1) * 0.1) / columns,
    h: Math.min(0.5, (HIGH - 0.3) / rows),
  };
  const top = (HIGH - rows * cell.h) / 2;
  const spot = useCallback(
    (i: number) => ({
      x: left + (i % columns) * (cell.w + 0.1),
      y: top + Math.floor(i / columns) * cell.h,
    }),
    [left, columns, cell.w, cell.h, top],
  );

  const draw = useCallback(
    (pen: Pen) => {
      const { rect, write, colours } = pen;
      const inner = left - EDGE * 1.7;
      const end = heading(pen, content, { w: inner, bottom: show ? 1.3 : 2 }) + 0.12;
      if (show) {
        const card = { x: EDGE, y: Math.max(end, 1.2), w: inner, h: 0 };
        card.h = HIGH - 0.4 - card.y;
        rect(card, { fill: colours.soft, round: 0.05 });
        const result = pick >= 0 ? show.options[pick]!.result : show.nothing;
        write(
          result,
          { x: card.x + 0.12, y: card.y + 0.05, w: card.w - 0.24, h: card.h - 0.1 },
          {
            size: 0.14,
            weight: 500,
            middle: true,
            colour: pick >= 0 ? colours.text : colours.quiet,
          },
        );
      }
      show?.options.forEach(({ title }, i) => {
        const { x, y } = spot(i);
        const waits = machine.missing(i).length > 0;
        rect(
          { x, y: y + 0.03, w: cell.w, h: cell.h - 0.06 },
          { fill: on[i] ? colours.accent : colours.soft, round: 0.05 },
        );
        write(
          title,
          { x: x + 0.4, y: y + 0.03, w: cell.w - 0.46, h: cell.h - 0.06 },
          {
            size: 0.14,
            weight: 600,
            middle: true,
            colour: on[i] ? colours.accentText : waits ? colours.quiet : colours.text,
          },
        );
      });
      if (!show) {
        on.forEach((lit, i) => {
          const { x, y } = spot(i);
          rect(
            { x, y: y + 0.03, w: cell.w, h: cell.h - 0.06 },
            { fill: lit ? colours.accent : colours.soft, round: 0.05 },
          );
        });
      }
      plate(pen, content, HIGH - 0.29);
    },
    [content, show, on, pick, machine, left, spot, cell.w, cell.h],
  );

  const front = -depth / 2 + 0.5;
  const knobs = useMemo(
    () =>
      on.map((lit, i): Shape => {
        const { x, y } = spot(i);
        return {
          is: "cylinder",
          at: [x + 0.2 - w / 2, 0.15 + HIGH - y - cell.h / 2, front + (lit ? 0.005 : 0.04)],
          size: [0.2, 0.08, 0.2],
          round: 28,
          turn: [Math.PI / 2, 0, 0],
          colour: lit ? skin.exhibits.glow : skin.exhibits.off,
        };
      }),
    [on, spot, w, cell.h, front, skin],
  );
  return (
    <>
      <Board w={w} h={HIGH} position={[0, 0.15 + HIGH / 2, front - 0.02]} draw={draw} skin={skin} />
      <Changing shapes={knobs} skin={skin} />
    </>
  );
}

/** Before and after, or two versions side by side. */
export function Comparison(props: ExhibitProps) {
  const { exhibit, skin } = props;
  const { content, width, depth, machine } = exhibit;
  const { sides } = content.show as ShowOf<"comparison">;
  const { pick } = machine;
  const { w, x } = sideOf(width, sides.length);
  const back = -depth / 2 + BACK;

  const top = useCallback(
    (pen: Pen) => {
      const inner = width - 0.1;
      heading(pen, content, { w: inner * 0.42, bottom: 0.7, text: false });
      pen.write(
        content.text,
        { x: inner * 0.46, y: 0.1, w: inner * 0.54 - EDGE, h: 0.4 },
        { size: 0.12, colour: pen.colours.quiet, middle: true },
      );
      plate(pen, content, 0.54, inner * 0.46);
    },
    [content, width],
  );
  return (
    <>
      <Board w={width - 0.1} h={0.76} position={[0, 2.28, back + AHEAD]} draw={top} skin={skin} />
      {sides.map((side, i) => (
        <Side
          key={side.title}
          side={side}
          w={w}
          x={x(i)}
          // The one that the visitor looks at comes forward.
          z={back + (i === pick ? 0.42 : 0.14)}
          active={i === pick}
          skin={skin}
        />
      ))}
    </>
  );
}

function Side({
  side: { title, points, sketch: drawing },
  w,
  x,
  z,
  active,
  skin,
}: {
  side: ShowOf<"comparison">["sides"][number];
  w: number;
  x: number;
  z: number;
  active: boolean;
  skin: ExhibitProps["skin"];
}) {
  const { h } = SIDE;
  const draw = useCallback(
    (pen: Pen) => {
      const { rect, write, dot, sketch, colours } = pen;
      const inner = w - 0.1;
      rect({ x: 0, y: 0, w: inner, h: 0.3 }, { fill: active ? colours.accent : colours.soft });
      write(
        title,
        { x: 0.12, y: 0, w: inner - 0.24, h: 0.3 },
        {
          size: 0.16,
          weight: 600,
          middle: true,
          colour: active ? colours.accentText : colours.text,
        },
      );
      let y = 0.38;
      if (drawing) {
        sketch(drawing, { x: 0.12, y, w: inner - 0.24, h: 0.68 });
        y += 0.74;
      }
      const room = (h - 0.1 - y - 0.05) / points.length;
      points.forEach((point, i) => {
        const start = drawing?.mirrored ? inner - 0.15 : 0.15;
        dot(start, y + i * room + 0.08, 0.025, { fill: colours.accent });
        write(
          point,
          { x: drawing?.mirrored ? 0.1 : 0.23, y: y + i * room, w: inner - 0.33, h: room - 0.02 },
          { size: 0.125, align: drawing?.mirrored ? "right" : "left" },
        );
      });
    },
    [title, points, drawing, w, h, active],
  );
  // Where it stands by itself there is a slab for it already.
  const slab = useMemo(
    (): Shape[] =>
      active
        ? [
            {
              at: [x, 0.17 + h / 2, z - 0.045],
              size: [w, h + 0.08, 0.08],
              colour: skin.exhibits.accent,
            },
          ]
        : [],
    [active, x, z, w, h, skin],
  );
  return (
    <>
      <Changing shapes={slab} skin={skin} />
      <Board w={w - 0.1} h={h - 0.02} position={[x, 0.17 + h / 2, z]} draw={draw} skin={skin} />
    </>
  );
}
