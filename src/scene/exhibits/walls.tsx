"use client";

import { useCallback, useMemo } from "react";
import { words } from "@/content/words";
import { mediaFiles } from "@/content/media";
import type { ShowOf } from "@/content/schema";
import type { Shape } from "@/scene/paint";
import { Board } from "./Board";
import { Changing, EDGE, heading, plate, type ExhibitProps } from "./parts";
import type { Pen } from "./pen";
import { usePicture } from "./picture";
import { AHEAD, BACK, HIGH } from "./still";

const MIDDLE = 0.15 + HIGH / 2;
const PLATE = HIGH - 0.29;

function Wall({ exhibit, skin, draw }: ExhibitProps & { draw: (pen: Pen) => void }) {
  const { width, depth } = exhibit;
  return (
    <Board
      w={width - 0.1}
      h={HIGH}
      position={[0, MIDDLE, -depth / 2 + BACK + AHEAD]}
      draw={draw}
      skin={skin}
    />
  );
}

/** Text on large panels. */
export function StoryWall(props: ExhibitProps) {
  const { content, width } = props.exhibit;
  const draw = useCallback(
    (pen: Pen) => {
      const w = width - 0.1;
      const { rect, write, colours } = pen;
      const panels = content.show?.type === "story-wall" ? content.show.panels : [];
      if (!panels.length) {
        // A name and one sentence, large enough to stand by themselves.
        const inner = w - EDGE * 2;
        const top = 0.45;
        const high = write(
          content.title,
          { x: EDGE, y: top, w: inner, h: 0.8 },
          { size: 0.36, weight: 700, min: 0.2 },
        );
        rect({ x: EDGE, y: top + high + 0.08, w: 0.7, h: 0.035 }, { fill: colours.accent });
        write(
          content.text,
          { x: EDGE, y: top + high + 0.24, w: inner, h: PLATE - 0.32 - top - high },
          { size: 0.19, colour: colours.quiet },
        );
        plate(pen, content, PLATE);
        return;
      }
      const left = w * 0.36;
      heading(pen, content, { w: left - EDGE * 1.5, bottom: PLATE - 0.06 });
      plate(pen, content, PLATE);
      const columns = panels.length > 2 ? 2 : 1;
      const rows = Math.ceil(panels.length / columns);
      const gap = 0.1;
      const cell = {
        w: (w - left - EDGE - gap * (columns - 1)) / columns,
        h: (HIGH - 0.3 - gap * (rows - 1)) / rows,
      };
      panels.forEach(({ title, text }, i) => {
        const x = left + (i % columns) * (cell.w + gap);
        const y = 0.15 + Math.floor(i / columns) * (cell.h + gap);
        rect({ x, y, ...cell }, { fill: colours.soft, round: 0.04 });
        rect({ x, y: y + 0.12, w: 0.03, h: 0.2 }, { fill: colours.accent });
        const inner = { x: x + 0.12, w: cell.w - 0.22 };
        const high = write(
          title,
          { ...inner, y: y + 0.1, h: 0.45 },
          { size: 0.13, weight: 600, min: 0.1 },
        );
        write(
          text,
          { ...inner, y: y + 0.14 + high, h: cell.h - high - 0.2 },
          { size: 0.115, colour: colours.quiet },
        );
      });
    },
    [content, width],
  );
  return <Wall {...props} draw={draw} />;
}

/** A display with pictures. Until they exist: a drawing of what the page does. */
export function Screen(props: ExhibitProps) {
  const { content, width, machine } = props.exhibit;
  const { views } = content.show as ShowOf<"screen">;
  const view = views[machine.pick]!;
  const slot = content.media[machine.pick];
  const picture = usePicture(slot ? mediaFiles[slot] : undefined);
  const draw = useCallback(
    (pen: Pen) => {
      const w = width - 0.1;
      const { rect, write, dot, sketch, colours, ctx } = pen;
      const left = Math.max(1.45, w * 0.34);
      heading(pen, content, { w: left - EDGE * 1.4, bottom: PLATE - 0.06 });
      plate(pen, content, PLATE);
      const display = { x: left, y: 0.13, w: w - left - EDGE, h: 1.62 };
      rect(display, { fill: colours.text, round: 0.05 });
      const page = { x: display.x + 0.06, y: 0.19, w: display.w - 0.12, h: display.h - 0.12 };
      if (picture) {
        // The whole picture, as large as it fits.
        const size = Math.min(page.w / picture.width, page.h / picture.height);
        const [pw, ph] = [picture.width * size, picture.height * size];
        ctx.drawImage(picture, page.x + (page.w - pw) / 2, page.y + (page.h - ph) / 2, pw, ph);
      } else sketch(view.sketch, page);
      const under = display.y + display.h + 0.06;
      write(view.title, { x: left, y: under, w: display.w, h: 0.2 }, { size: 0.13, weight: 600 });
      write(
        view.text,
        { x: left, y: under + 0.17, w: display.w, h: 0.32 },
        { size: 0.1, colour: colours.quiet },
      );
      if (views.length > 1) {
        views.forEach((_, i) =>
          dot(w - EDGE - 0.05 - (views.length - 1 - i) * 0.13, under + 0.09, 0.035, {
            fill: i === machine.pick ? colours.accent : colours.line,
          }),
        );
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the machine is the same object for ever
    [content, views, view, picture, width],
  );
  return <Wall {...props} draw={draw} />;
}

/** A question, the options, what the visitor would choose, the real choice and its reason. */
export function DecisionWall(props: ExhibitProps) {
  const { content, width, machine } = props.exhibit;
  const { options, chosen, reason } = content.show as ShowOf<"decision-wall">;
  const { pick } = machine;
  const draw = useCallback(
    (pen: Pen) => {
      const w = width - 0.1;
      const inner = w - EDGE * 2;
      const { rect, write, colours } = pen;
      const top = heading(pen, content, { w: inner, title: 0.3, bottom: 1 }) + 0.08;
      const gap = 0.1;
      const cell = { w: (inner - gap * (options.length - 1)) / options.length, h: 1.84 - top };
      options.forEach((option, i) => {
        const x = EDGE + i * (cell.w + gap);
        const real = pick >= 0 && i === chosen;
        rect(
          { x, y: top, ...cell },
          {
            fill: real ? colours.accent : colours.soft,
            round: 0.05,
            ...(pick === i && !real && { stroke: colours.quiet }),
          },
        );
        const colour = real ? colours.accentText : colours.text;
        const area = { x: x + 0.1, w: cell.w - 0.2 };
        const high = write(
          option.title,
          { ...area, y: top + 0.08, h: 0.34 },
          { size: 0.14, weight: 600, min: 0.09, colour },
        );
        write(
          option.text,
          { ...area, y: top + 0.12 + high, h: cell.h - high - 0.18 },
          { size: 0.105, colour: real ? colours.accentText : colours.quiet },
        );
      });
      const under = 1.9;
      if (pick < 0) {
        write(
          words.exhibit.choose,
          { x: EDGE, y: under, w: inner, h: 0.3 },
          { size: 0.15, weight: 600, colour: colours.accent },
        );
      } else {
        write(reason, { x: EDGE, y: under, w: inner, h: 0.29 }, { size: 0.115, weight: 500 });
      }
      plate(pen, content, PLATE);
    },
    [content, options, chosen, reason, pick, width],
  );
  return <Wall {...props} draw={draw} />;
}

/** Real code, with the lines that matter. */
export function CodeWall(props: ExhibitProps) {
  const { content, width, machine } = props.exhibit;
  const { samples } = content.show as ShowOf<"code-wall">;
  const sample = samples[machine.pick]!;
  const position = samples.length > 1 ? `${machine.pick + 1} / ${samples.length}` : "";
  const draw = useCallback(
    (pen: Pen) => {
      const w = width - 0.1;
      const { rect, write, colours, ctx } = pen;
      const top = heading(pen, content, { w: w - EDGE * 2, title: 0.3, bottom: 0.76 }) + 0.06;
      const box = { x: EDGE, y: top, w: w * 0.69, h: PLATE - 0.08 - top };
      rect(box, { fill: colours.text, round: 0.05 });
      const lines = sample.code.split("\n");
      const longest = Math.max(...lines.map((line) => line.length));
      ctx.font = `10px ${getComputedStyle(document.documentElement).getPropertyValue("--font-mono") || "monospace"}`;
      const letter = ctx.measureText("0").width / 10;
      const size = Math.min(
        0.13,
        (box.w - 0.2) / (longest * letter),
        (box.h - 0.14) / (lines.length * 1.2),
      );
      const step = size * 1.2;
      const start = top + Math.max(0.07, (box.h - lines.length * step) / 2);
      lines.forEach((line, i) => {
        const y = start + i * step;
        const marked = sample.marks.includes(i + 1);
        if (marked) rect({ x: box.x, y, w: box.w, h: step }, { fill: colours.accent });
        write(
          line || " ",
          { x: box.x + 0.1, y, w: box.w, h: step },
          {
            size,
            min: size,
            mono: true,
            colour: marked ? colours.accentText : colours.line,
            middle: true,
          },
        );
      });
      const side = { x: box.x + box.w + 0.12, w: w - EDGE - box.x - box.w - 0.12 };
      let y = top;
      y +=
        write(sample.title, { ...side, y, h: 0.5 }, { size: 0.14, weight: 600, min: 0.09 }) + 0.03;
      write(
        sample.note,
        { ...side, y, h: box.h - (y - top) - 0.3 },
        { size: 0.105, colour: colours.quiet },
      );
      write(
        sample.language,
        { ...side, y: top + box.h - 0.17, h: 0.17 },
        { size: 0.1, weight: 600, colour: colours.accent },
      );
      write(
        position,
        { ...side, y: top + box.h - 0.17, h: 0.17 },
        { size: 0.1, align: "right", colour: colours.quiet },
      );
      plate(pen, content, PLATE);
    },
    [content, sample, position, width],
  );
  return <Wall {...props} draw={draw} />;
}

/** The line of a timeline, from the top of the board. */
const LINE = 1.22;

/** Dated points on a line. The chosen one tells its story. */
export function Timeline(props: ExhibitProps) {
  const { exhibit, skin } = props;
  const { content, width, depth, machine } = exhibit;
  const { points } = content.show as ShowOf<"timeline">;
  const { pick } = machine;
  const w = width - 0.1;
  const step = (w - EDGE * 2) / points.length;
  const draw = useCallback(
    (pen: Pen) => {
      const { rect, write, line, colours } = pen;
      heading(pen, content, { w: Math.min(w - EDGE * 2, 5), bottom: LINE - 0.34 });
      line([EDGE, LINE], [w - EDGE, LINE], colours.line, 0.03);
      const x = (i: number) => EDGE + (i + 0.5) * step;
      if (pick > 0) line([x(0), LINE], [x(pick), LINE], colours.accent, 0.03);
      points.forEach(({ when, title }, i) => {
        const now = i === pick;
        const area = { x: x(i) - step / 2 + 0.03, w: step - 0.06 };
        write(
          when,
          { ...area, y: LINE - 0.3, h: 0.2 },
          {
            size: 0.13,
            weight: 700,
            min: 0.09,
            align: "center",
            colour: now ? colours.accent : colours.text,
          },
        );
        write(
          title,
          { ...area, y: LINE + 0.12, h: 0.32 },
          { size: 0.1, weight: now ? 600 : 400, align: "center" },
        );
      });
      const card = { x: EDGE, y: LINE + 0.5, w: w - EDGE * 2, h: 0.42 };
      rect(card, { fill: colours.soft, round: 0.04 });
      // The card points at the one it belongs to.
      line([x(pick), LINE + 0.44], [x(pick), LINE + 0.52], colours.accent, 0.03);
      write(
        points[pick]!.text,
        { x: card.x + 0.12, y: card.y + 0.03, w: card.w - 0.24, h: card.h - 0.06 },
        { size: 0.125, middle: true },
      );
      plate(pen, content, PLATE);
    },
    [content, points, pick, step, w],
  );
  const balls = useMemo(
    () =>
      points.map((_, i): Shape => {
        const size = i === pick ? 0.176 : 0.11;
        const { glow, accent, off } = skin.exhibits;
        return {
          is: "ball",
          at: [EDGE + (i + 0.5) * step - w / 2, 0.15 + HIGH - LINE, -depth / 2 + 0.17],
          size: [size, size, size],
          round: 20,
          colour: i === pick ? glow : i < pick ? accent : off,
        };
      }),
    [points, pick, step, w, depth, skin],
  );
  return (
    <>
      <Wall {...props} draw={draw} />
      <Changing shapes={balls} skin={skin} />
    </>
  );
}
