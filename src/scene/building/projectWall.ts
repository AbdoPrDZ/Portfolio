import { projects } from "@/content/projects/index";
import type { Project, Show } from "@/content/schema";
import { words } from "@/content/words";
import { showOf } from "@/city/exhibits";
import type { WallPart } from "@/city/kit/walls";
import { createPen, type BoardColours, type Pen } from "@/scene/exhibits/pen";

type Shown = Extract<Project, { visibility: "show" }>;
type Modules = Extract<Show, { type: "module-install" }>;
type Area = { x: number; y: number; w: number; h: number };

/** Around everything, and between two columns, in metres. */
const EDGE = 0.26;
const GAP = 0.3;
const say = words.wall;

/** The small line over a text that says what it is. */
const label = (pen: Pen, text: string, area: Area) =>
  pen.write(text.toUpperCase(), area, { size: 0.082, weight: 600, colour: pen.colours.accent });

/** The names of what it is built with, side by side. Says how high they became. */
function chips(pen: Pen, names: string[], { x, y, w }: Area) {
  const { ctx, colours } = pen;
  const [high, size] = [0.21, 0.1];
  let [left, top] = [x, y];
  for (const name of names) {
    ctx.font = `500 ${size}px ${getComputedStyle(document.body).fontFamily}`;
    const wide = ctx.measureText(name).width + 0.2;
    if (left + wide > x + w && left > x) [left, top] = [x, top + high + 0.07];
    pen.rect({ x: left, y: top, w: wide, h: high }, { fill: colours.soft, round: high / 2 });
    pen.write(
      name,
      { x: left, y: top, w: wide, h: high },
      { size, weight: 500, align: "center", middle: true },
    );
    left += wide + 0.07;
  }
  return top + high - y;
}

/** Points in columns, each with a number, a name and its text. */
function points(
  pen: Pen,
  all: { title?: string | undefined; text: string }[],
  { x, y, w, h }: Area,
  columns: number,
  size: number,
) {
  const rows = Math.ceil(all.length / columns);
  const [wide, high] = [(w - GAP * (columns - 1)) / columns, (h - 0.16 * (rows - 1)) / rows];
  all.forEach(({ title, text }, i) => {
    const at = {
      x: x + (i % columns) * (wide + GAP),
      y: y + Math.floor(i / columns) * (high + 0.16),
    };
    pen.line([at.x, at.y], [at.x + wide, at.y], pen.colours.line, 0.008);
    let top = at.y + 0.09;
    if (title)
      top +=
        pen.write(
          title,
          { ...at, y: top, w: wide, h: size * 1.6 },
          { size: size * 1.2, weight: 600 },
        ) + 0.03;
    pen.write(
      text,
      { ...at, y: top, w: wide, h: at.y + high - top },
      { size, colour: pen.colours.quiet },
    );
  });
}

const section = (project: Shown, title: string) =>
  project.sections.find((one) => one.title === title);

/** The first column of a panel: the project, and what this wall is about. Says where the rest begins. */
function heading(pen: Pen, project: Shown, title: string, text: string, { x, y, w, h }: Area) {
  const wide = 2.15;
  label(pen, project.name, { x, y, w: wide, h: 0.12 });
  const high = pen.write(title, { x, y: y + 0.16, w: wide, h: 0.95 }, { size: 0.33, weight: 700 });
  if (text)
    pen.write(
      text,
      { x, y: y + 0.3 + high, w: wide, h: h - high - 0.3 },
      { size: 0.115, colour: pen.colours.quiet },
    );
  const next = x + wide + GAP * 1.6;
  pen.line([next - GAP * 0.8, y], [next - GAP * 0.8, y + h], pen.colours.line, 0.008);
  return { x: next, y, w: x + w - next, h };
}

function introduction(pen: Pen, project: Shown, { x, y, w, h }: Area) {
  const wide = 3.1;
  label(pen, say.project, { x, y, w: wide, h: 0.12 });
  let top = y + 0.12;
  top += pen.write(project.name, { x, y: top, w: wide, h: 0.7 }, { size: 0.47, weight: 700 });
  top += pen.write(project.summary, { x, y: top + 0.02, w: wide, h: 0.75 }, { size: 0.12 }) + 0.12;
  chips(pen, project.stack, { x, y: top - 0.02, w: wide, h: 0.5 });
  const [link] = project.links;
  if (link) {
    const address = link.url.replace(/^https:\/\//, "");
    pen.write(
      address,
      { x, y: y + h - 0.3, w: wide, h: 0.14 },
      { size: 0.1, weight: 500, colour: pen.colours.accent },
    );
    if (link.licence)
      pen.write(
        link.licence,
        { x, y: y + h - 0.13, w: wide, h: 0.13 },
        { size: 0.085, colour: pen.colours.quiet },
      );
  }

  const right = x + wide + GAP * 1.6;
  pen.line([right - GAP * 0.8, y], [right - GAP * 0.8, y + h], pen.colours.line, 0.008);
  const rest = { x: right, w: x + w - right };
  const [problem, how] = [section(project, "The problem"), section(project, "How it works")];
  let below = y;
  if (problem?.text) {
    label(pen, problem.title, { ...rest, y, h: 0.12 });
    below +=
      0.16 + pen.write(problem.text, { ...rest, y: y + 0.15, h: 0.4 }, { size: 0.145 }) + 0.12;
  }
  if (how?.points) {
    label(pen, how.title, { ...rest, y: below, h: 0.12 });
    below += 0.19;
    points(
      pen,
      how.points,
      { ...rest, y: below, h: y + h - below },
      how.points.length > 4 ? 3 : 2,
      0.098,
    );
  }
}

/** A page of the app with its menu, as its module declares it. The lines are empty: nobody invents data. */
function page(pen: Pen, menu: string[], own: string, title: string, columns: string[], area: Area) {
  const { colours } = pen;
  pen.rect(area, { fill: colours.board, stroke: colours.line, round: 0.05 });
  const side = Math.min(0.62, area.w * 0.27);
  pen.rect({ ...area, w: side }, { fill: colours.soft, round: 0.05 });
  menu.forEach((name, i) => {
    const row = { x: area.x + 0.05, y: area.y + 0.12 + i * 0.2, w: side - 0.1, h: 0.16 };
    if (name === own) pen.rect(row, { fill: colours.accent, round: 0.03 });
    pen.write(
      name,
      { ...row, x: row.x + 0.04, w: row.w - 0.06 },
      {
        size: 0.082,
        min: 0.06,
        middle: true,
        colour: name === own ? colours.accentText : colours.quiet,
      },
    );
  });
  const [x, w] = [area.x + side + 0.12, area.w - side - 0.24];
  pen.write(title, { x, y: area.y + 0.1, w, h: 0.2 }, { size: 0.15, weight: 600 });
  const wide = w / columns.length;
  const top = area.y + 0.42;
  columns.forEach((name, i) =>
    pen.write(
      name,
      { x: x + i * wide, y: top, w: wide - 0.04, h: 0.13 },
      {
        size: 0.082,
        min: 0.055,
        weight: 600,
        colour: colours.quiet,
      },
    ),
  );
  for (let y = top + 0.19; y < area.y + area.h - 0.12; y += 0.19) {
    pen.line([x, y], [x + w, y], colours.line, 0.007);
    columns.forEach((_, i) =>
      pen.rect(
        { x: x + i * wide, y: y + 0.075, w: wide * (i ? 0.45 : 0.62), h: 0.04 },
        {
          fill: colours.soft,
          round: 0.02,
        },
      ),
    );
  }
}

/** The tables that the modules bring, with their fields. */
function tables(pen: Pen, all: { name: string; columns: string[] }[], { x, y, w, h }: Area) {
  const wide = (w - 0.12 * (all.length - 1)) / all.length;
  all.forEach(({ name, columns }, i) => {
    const left = x + i * (wide + 0.12);
    const high = Math.min(h, 0.3 + columns.length * 0.155 + 0.06);
    pen.rect({ x: left, y, w: wide, h: high }, { fill: pen.colours.soft, round: 0.04 });
    pen.write(
      name,
      { x: left + 0.07, y: y + 0.06, w: wide - 0.14, h: 0.16 },
      {
        size: 0.092,
        min: 0.06,
        weight: 600,
        mono: true,
        colour: pen.colours.accent,
      },
    );
    columns.forEach((column, k) =>
      pen.write(
        column,
        { x: left + 0.07, y: y + 0.27 + k * 0.155, w: wide - 0.14, h: 0.14 },
        {
          size: 0.08,
          min: 0.06,
          mono: true,
          colour: pen.colours.quiet,
        },
      ),
    );
  });
}

function pages(pen: Pen, project: Shown, show: Modules, area: Area) {
  const rest = heading(pen, project, say.pages, say.drawn, area);
  const withPage = show.modules.filter((one) => one.page);
  const menu = [...show.core.menus, ...show.modules.flatMap(({ menus = [] }) => menus)]
    .sort((a, b) => a.place - b.place)
    .map(({ title }) => title);
  const brought = show.modules.flatMap((one) => one.tables ?? []);
  const extra = show.modules.flatMap(({ adds }) => (adds ? [adds] : []));
  const share = brought.length ? 0.64 : 1;
  // A page with many columns gets more room.
  const needs = withPage.map(({ page }) => 2.2 + page!.columns.length);
  const unit = (rest.w * share - 0.18 * (withPage.length - 1)) / needs.reduce((a, b) => a + b, 0);
  let left = rest.x;
  withPage.forEach((one, i) => {
    const own = one.menus?.[0]?.title ?? "";
    const more = extra.flatMap(({ table, heading }) =>
      one.tables?.some(({ name }) => name === table) ? [heading] : [],
    );
    page(pen, menu, own, one.page!.title, [...one.page!.columns, ...more], {
      x: left,
      y: rest.y,
      w: needs[i]! * unit,
      h: rest.h,
    });
    left += needs[i]! * unit + 0.18;
  });
  if (!brought.length) return;
  const x = rest.x + rest.w * share + GAP;
  const w = rest.x + rest.w - x;
  label(pen, say.tables, { x, y: rest.y, w, h: 0.12 });
  tables(pen, brought, { x, y: rest.y + 0.2, w, h: rest.h - 0.2 });
}

function today(pen: Pen, project: Shown, area: Area) {
  const [now, next] = [section(project, "What exists today"), section(project, "What comes next")];
  const rest = heading(pen, project, now?.title ?? project.name, now?.text ?? "", area);
  const split = next ? rest.h * 0.62 : rest.h;
  if (now?.points) {
    const wide = (rest.w - GAP * (now.points.length - 1)) / now.points.length;
    now.points.forEach(({ text }, i) => {
      const x = rest.x + i * (wide + GAP);
      pen.dot(x + 0.13, rest.y + 0.14, 0.13, { fill: pen.colours.accent });
      const [a, b] = [x + 0.13, rest.y + 0.14];
      pen.line([a - 0.055, b + 0.005], [a - 0.015, b + 0.045], pen.colours.accentText, 0.024);
      pen.line([a - 0.015, b + 0.045], [a + 0.06, b - 0.045], pen.colours.accentText, 0.024);
      pen.write(
        text,
        { x, y: rest.y + 0.4, w: wide, h: split - 0.45 },
        { size: 0.15, weight: 500 },
      );
    });
  }
  if (!next?.text) return;
  const y = rest.y + split;
  pen.line([rest.x, y], [rest.x + rest.w, y], pen.colours.line, 0.008);
  label(pen, next.title, { ...rest, y: y + 0.12, h: 0.12 });
  pen.write(next.text, { ...rest, y: y + 0.29, h: rest.h - split - 0.29 }, { size: 0.15 });
}

function decisions(pen: Pen, project: Shown, area: Area) {
  const own = section(project, "Decisions");
  const rest = heading(pen, project, own?.title ?? project.name, own?.text ?? say.decisions, area);
  if (own?.points) points(pen, own.points, rest, own.points.length, 0.135);
}

/**
 * One panel of a project wall, in metres. A project that may only be named gets its name and its general description,
 * whatever else is known about it.
 */
export function drawProjectWall(
  ctx: CanvasRenderingContext2D,
  [id, part]: string[],
  size: { width: number; height: number },
  colours: BoardColours,
) {
  const pen = createPen(ctx, colours);
  const project = projects.find((one) => one.id === id);
  pen.rect({ x: 0, y: 0, w: size.width, h: size.height }, { fill: colours.board });
  if (!project) return;
  const area = { x: EDGE, y: EDGE, w: size.width - EDGE * 2, h: size.height - EDGE * 2 };
  if (project.visibility === "limited") {
    const high = pen.write(project.name, { ...area, h: 0.9 }, { size: 0.56, weight: 700 });
    pen.write(
      project.summary,
      { ...area, y: area.y + high + 0.1, w: Math.min(area.w, 5) },
      { size: 0.17 },
    );
    return;
  }
  const show = showOf(project.id, "module-install");
  const draw: Record<WallPart, () => void> = {
    introduction: () => introduction(pen, project, area),
    pages: () => (show ? pages(pen, project, show, area) : introduction(pen, project, area)),
    today: () => today(pen, project, area),
    decisions: () => decisions(pen, project, area),
  };
  draw[part as WallPart]();
  if (process.env.NODE_ENV === "development" && pen.spilled.length)
    console.warn(`Does not fit on the wall of ${id}:`, pen.spilled);
}
