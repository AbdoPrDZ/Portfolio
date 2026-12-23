import type { Sketch } from "@/content/schema";
import type { Skin } from "@/scene/skins/base";

/** Pixels for each metre of a board. */
export const PIXELS = 190;
/**
 * The smallest letters on a board, in metres. From where a visitor stands to look at an exhibit, they are
 * about 14 pixels high on a screen of 1080 lines.
 */
export const SMALLEST = 0.08;
const LINE = 1.3;

export type BoardColours = Skin["exhibits"];
type Look = {
  size: number;
  /** Text gets smaller until it fits, down to `SMALLEST`. */
  min?: number;
  weight?: 400 | 500 | 600 | 700;
  colour?: string;
  align?: "left" | "center" | "right";
  /** Where the text is when it is lower than its box. */
  middle?: boolean;
  mono?: boolean;
};
type Area = { x: number; y: number; w: number; h: number };

export type Pen = ReturnType<typeof createPen>;

/** Draws on a board in metres, from its upper left corner. */
export function createPen(ctx: CanvasRenderingContext2D, colours: BoardColours) {
  const fonts = getComputedStyle(document.body);
  const sans = fonts.fontFamily;
  const mono =
    getComputedStyle(document.documentElement).getPropertyValue("--font-mono") || "monospace";
  /** Text that did not fit, for the tests and for whoever writes the content. */
  const spilled: string[] = [];
  let smallest = Infinity;

  const setFont = (size: number, { weight = 400, mono: code }: Look) => {
    // Letters are measured in large pixels, because browsers round small ones.
    ctx.font = `${weight} ${size}px ${code ? mono : sans}`;
  };

  /** Breaks a text into lines that are not wider than the box. */
  function wrap(text: string, width: number) {
    return text.split("\n").flatMap((paragraph) => {
      const lines = [""];
      for (const word of paragraph.split(" ")) {
        const longer = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
        if (ctx.measureText(longer).width <= width || !lines.at(-1))
          lines[lines.length - 1] = longer;
        else lines.push(word);
      }
      return lines;
    });
  }

  function rect({ x, y, w, h }: Area, look: { fill?: string; stroke?: string; round?: number }) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, look.round ?? 0);
    if (look.fill) {
      ctx.fillStyle = look.fill;
      ctx.fill();
    }
    if (look.stroke) {
      ctx.strokeStyle = look.stroke;
      ctx.lineWidth = 0.012;
      ctx.stroke();
    }
  }

  /** Writes a text into a box, as large as it fits, and says how high it became. */
  function write(text: string, area: Area, look: Look) {
    const { min = Math.min(SMALLEST, look.size), align = "left", middle = false } = look;
    let size = look.size;
    let lines: string[];
    for (;;) {
      setFont(size, look);
      lines = look.mono ? text.split("\n") : wrap(text, area.w);
      const wide = Math.max(...lines.map((line) => ctx.measureText(line).width));
      const fits = wide <= area.w + 1e-6 && lines.length * size * LINE <= area.h + size * 0.3;
      if (fits) break;
      if (size <= min + 1e-9) {
        spilled.push(text);
        break;
      }
      size = Math.max(min, size * 0.94);
    }
    smallest = Math.min(smallest, size);
    const high = lines.length * size * LINE;
    const top = area.y + (middle ? Math.max(0, (area.h - high) / 2) : 0);
    ctx.fillStyle = look.colour ?? colours.text;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    const x = area.x + (align === "center" ? area.w / 2 : align === "right" ? area.w : 0);
    lines.forEach((line, i) => ctx.fillText(line, x, top + (i + 0.5) * size * LINE));
    return high;
  }

  function line(from: [number, number], to: [number, number], colour: string, thick = 0.02) {
    ctx.beginPath();
    ctx.moveTo(...from);
    ctx.lineTo(...to);
    ctx.strokeStyle = colour;
    ctx.lineWidth = thick;
    ctx.lineCap = "round";
    ctx.stroke();
  }

  function dot(x: number, y: number, r: number, look: { fill?: string; stroke?: string }) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (look.fill) {
      ctx.fillStyle = look.fill;
      ctx.fill();
    }
    if (look.stroke) {
      ctx.strokeStyle = look.stroke;
      ctx.lineWidth = 0.02;
      ctx.stroke();
    }
  }

  /** A page or a thing as named areas. */
  function sketch({ rows, tall, mirrored }: Sketch, area: Area) {
    rect(area, { fill: colours.board, stroke: colours.line, round: 0.04 });
    const gap = 0.05;
    const inner = { x: area.x + gap, y: area.y + gap, w: area.w - gap * 2, h: area.h - gap * 2 };
    const parts = rows.map((_, i) => (i === tall ? 2.6 : 1));
    const unit = (inner.h - gap * (rows.length - 1)) / parts.reduce((sum, part) => sum + part, 0);
    let y = inner.y;
    rows.forEach((row, i) => {
      const h = unit * parts[i]!;
      const w = (inner.w - gap * (row.length - 1)) / row.length;
      const cells = mirrored ? [...row].reverse() : row;
      cells.forEach((name, k) => {
        const cell = { x: inner.x + k * (w + gap), y, w, h };
        const first = i === 0;
        rect(cell, { fill: first ? colours.text : colours.soft, round: 0.025 });
        write(
          name,
          { ...cell, x: cell.x + 0.03, w: cell.w - 0.06 },
          {
            size: 0.11,
            weight: 500,
            align: "center",
            middle: true,
            colour: first ? colours.board : colours.text,
          },
        );
      });
      y += h + gap;
    });
  }

  return {
    ctx,
    colours,
    rect,
    write,
    line,
    dot,
    sketch,
    spilled,
    /** The height of the smallest letters so far, in metres. */
    get smallest() {
      return smallest;
    },
  };
}
