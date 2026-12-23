"use client";

import { useFrame } from "@react-three/fiber";
import { useCallback, useMemo, useRef, type ReactNode } from "react";
import { Color, type Group } from "three";
import { tellInstall } from "@/content/install";
import type { ShowOf } from "@/content/schema";
import { words } from "@/content/words";
import { INSTALL_STEPS } from "@/sim/exhibits/install";
import { ease, mix } from "@/sim/space";
import { Many, type One } from "@/scene/Many";
import { isCalm } from "@/scene/motion";
import { shapesGeometry } from "@/scene/paint";
import { Board } from "../Board";
import { EDGE, heading, plate, type ExhibitProps } from "../parts";
import type { Pen } from "../pen";
import { AHEAD, BACK, HIGH, PLATFORM } from "../still";

type Show = ShowOf<"module-install">;

/** Where things are on the wall, in metres from its upper left corner. */
const LEFT = { x: EDGE, w: 1.72 };
const DATABASE = { x: 2.02, w: 2.98 };
const APP = { x: 5.12, w: 1.62 };
const TOP = 0.14;
const FRAME = { y: 0.44, h: 1.9 };
const CARD = { y: 1.02, h: 1.26, gap: 0.08 };
const TABLES = 3;

/** Low enough to look over, as the platform: nothing on the wall may be hidden. */
const CRATE = 0.27;
const STRIP = 0.17;

/** The tables that modules bring, each with the module it comes from. */
const tablesOf = ({ modules }: Show) =>
  modules
    .flatMap(({ tables = [] }, module) => tables.map((table) => ({ ...table, module })))
    .slice(0, TABLES);

/**
 * A J-ERP database and the app in front of it. Installing a module makes its page, its tables, its data and
 * its menus appear in the order of the real code.
 */
export function ModuleInstall(props: ExhibitProps) {
  const { exhibit, skin, version } = props;
  const { content, width, depth, machine } = exhibit;
  const show = content.show as Show;
  const installer = machine.installer!;
  const { modules, core } = show;
  const w = width - 0.1;
  const face = -depth / 2 + BACK + AHEAD;

  const draw = useCallback(
    (pen: Pen) => {
      // The state is read here, so the wall is drawn again with each version of it.
      void version;
      const { rect, write, dot, colours } = pen;
      const say = words.install;
      const { now, result } = installer;
      const end = heading(pen, content, { x: LEFT.x, w: LEFT.w, bottom: 1.0 });

      let y = Math.max(end + 0.06, 0.98);
      const running = INSTALL_STEPS.findIndex(({ id }) => id === now);
      INSTALL_STEPS.forEach(({ id }, i) => {
        const active = id === now;
        const done = result === "installed" || (running >= 0 && i < running);
        const colour = active ? colours.accent : done ? colours.good : colours.line;
        dot(LEFT.x + 0.06, y + 0.075, 0.045, { fill: colour });
        write(
          say.steps[id].title,
          { x: LEFT.x + 0.17, y, w: LEFT.w - 0.17, h: 0.17 },
          {
            size: 0.115,
            weight: active ? 700 : 500,
            colour: active ? colours.accent : colours.text,
          },
        );
        y += 0.17;
      });
      const isBad = now === "undo" || result === "undone";
      write(
        tellInstall(modules, installer),
        { x: LEFT.x, y: y + 0.05, w: LEFT.w, h: HIGH - 0.36 - y },
        { size: 0.115, weight: 600, colour: isBad ? colours.bad : colours.text },
      );
      plate(pen, content, HIGH - 0.27);

      // One frame around everything that happens in the transaction.
      const inside = now === "tables" || now === "rows" || now === "menus";
      const colour = now === "undo" ? colours.bad : inside ? colours.accent : colours.line;
      rect(
        { x: DATABASE.x - 0.07, y: 0.07, w: w - DATABASE.x - 0.02, h: HIGH - 0.13 },
        { stroke: colour, round: 0.07 },
      );
      const title = (text: string, x: number) =>
        write(text, { x, y: TOP, w: 1.6, h: 0.2 }, { size: 0.14, weight: 700 });
      title(say.database, DATABASE.x + 0.03);
      title(say.app, APP.x);
      if (inside || now === "undo") {
        write(
          now === "undo" ? say.undoing : say.transaction,
          { x: DATABASE.x + 1.1, y: TOP, w: DATABASE.w - 1.2, h: 0.2 },
          { size: 0.115, weight: 700, align: "right", colour },
        );
      }

      // What was there before, with the rows that a module brought.
      const cell = (DATABASE.w - 0.06 - CARD.gap * (core.tables.length - 1)) / core.tables.length;
      core.tables.forEach((name, i) => {
        const area = { x: DATABASE.x + i * (cell + CARD.gap), y: FRAME.y, w: cell, h: 0.42 };
        rect(area, { fill: colours.soft, round: 0.03 });
        write(
          name,
          { ...area, x: area.x + 0.04, w: cell - 0.08, h: 0.2 },
          { size: 0.095, weight: 600, align: "center", middle: true, colour: colours.quiet },
        );
        const rows = modules.reduce((sum, module, k) => {
          const mine = module.rows?.find(({ table }) => table === name);
          return sum + (mine && installer.has(k, "rows") ? mine.count : 0);
        }, 0);
        if (rows) {
          write(
            say.rows(rows),
            { ...area, y: area.y + 0.19, h: 0.2 },
            { size: 0.105, weight: 700, align: "center", middle: true, colour: colours.good },
          );
        }
      });
      // Places that wait for the tables.
      const wide = (DATABASE.w - 0.06 - CARD.gap * (TABLES - 1)) / TABLES;
      for (let i = 0; i < TABLES; i++) {
        rect(
          { x: DATABASE.x + i * (wide + CARD.gap), y: CARD.y, w: wide, h: CARD.h },
          { stroke: colours.soft, round: 0.03 },
        );
      }
      drawMenu(pen, show, (k) => installer.has(k, "menus"));
    },
    [content, show, modules, core, installer, version, w],
  );

  const tables = tablesOf(show);
  const wide = (DATABASE.w - 0.06 - CARD.gap * (TABLES - 1)) / TABLES;
  // The page of the module that was asked for last. One without a page shows the one it changes.
  const paged = [installer.chosen, ...modules.map((_, i) => i).reverse()].find(
    (i) => i >= 0 && modules[i]!.page && installer.has(i, "menus"),
  );
  return (
    <>
      <Board w={w} h={HIGH} position={[0, 0.15 + HIGH / 2, face]} draw={draw} skin={skin} />
      {tables.map((table, i) => (
        <Pop
          key={table.name}
          shown={installer.has(table.module, "tables")}
          position={[
            DATABASE.x + i * (wide + CARD.gap) + wide / 2 - w / 2,
            0.15 + HIGH - CARD.y - CARD.h / 2,
            face + 0.05,
          ]}
        >
          <Table {...{ table, show, props, wide }} />
        </Pop>
      ))}
      <Pop
        shown={paged !== undefined}
        position={[APP.x + 1.2 - w / 2, 0.15 + HIGH - 1.44, face + 0.05]}
      >
        <Page {...{ show, props, module: paged }} />
      </Pop>
      <Crates {...props} show={show} />
    </>
  );
}

const MENU = { row: 0.165, w: 0.74 };

/** The menu of the app, in the order that the modules ask for. */
function drawMenu(
  { rect, write, colours }: Pen,
  { core, modules }: Show,
  has: (i: number) => boolean,
) {
  rect({ x: APP.x, y: FRAME.y, w: MENU.w, h: FRAME.h }, { fill: colours.soft, round: 0.04 });
  const entries = [
    ...core.menus.map((menu) => ({ ...menu, own: false })),
    ...modules.flatMap(({ menus = [] }, i) =>
      has(i) ? menus.map((menu) => ({ ...menu, own: true })) : [],
    ),
  ].sort((a, b) => a.place - b.place);
  let y = FRAME.y + 0.06;
  for (const { title, items = [], own } of entries) {
    [title, ...items].forEach((text, i) => {
      write(
        text,
        { x: APP.x + 0.07 + (i ? 0.07 : 0), y, w: MENU.w - (i ? 0.17 : 0.1), h: MENU.row },
        {
          size: 0.105,
          weight: i ? 400 : 600,
          middle: true,
          colour: own ? colours.accent : colours.quiet,
        },
      );
      y += MENU.row;
    });
  }
}

/** Something that comes out of the wall when it is there. */
function Pop({
  shown,
  position,
  children,
}: {
  shown: boolean;
  position: [number, number, number];
  children: ReactNode;
}) {
  const group = useRef<Group>(null);
  const size = useRef(shown ? 1 : 0);
  useFrame((_, delta) => {
    if (!group.current) return;
    const wanted = shown ? 1 : 0;
    size.current = isCalm() ? wanted : mix(size.current, wanted, ease(7, delta));
    if (Math.abs(size.current - wanted) < 0.01) size.current = wanted;
    group.current.visible = size.current > 0;
    group.current.scale.setScalar(Math.max(size.current, 0.001));
    group.current.position.z = position[2] + (1 - size.current) * 0.5;
  });
  return (
    <group ref={group} position={position}>
      {children}
    </group>
  );
}

function Table({
  table: { name, columns },
  show: { modules },
  props: { exhibit, skin, version },
  wide,
}: {
  table: ReturnType<typeof tablesOf>[number];
  show: Show;
  props: ExhibitProps;
  wide: number;
}) {
  const installer = exhibit.machine.installer!;
  const draw = useCallback(
    ({ rect, write, colours }: Pen) => {
      void version;
      rect({ x: 0, y: 0, w: wide, h: 0.2 }, { fill: colours.accent });
      write(
        name,
        { x: 0.05, y: 0, w: wide - 0.1, h: 0.2 },
        { size: 0.105, weight: 700, middle: true, colour: colours.accentText },
      );
      const added = modules.flatMap(({ adds }, i) =>
        adds?.table === name && installer.has(i, "tables") ? [adds.column] : [],
      );
      [...columns, ...added].forEach((column, i) =>
        write(
          column,
          { x: 0.07, y: 0.225 + i * 0.128, w: wide - 0.12, h: 0.128 },
          {
            size: 0.095,
            weight: i >= columns.length ? 700 : 400,
            middle: true,
            colour: i >= columns.length ? colours.good : colours.text,
          },
        ),
      );
    },
    [name, columns, modules, installer, wide, version],
  );
  return <Board w={wide} h={CARD.h} draw={draw} skin={skin} />;
}

const PAGE = { w: 0.8, h: 1.76 };

function Page({
  show: { modules },
  props: { exhibit, skin, version },
  module,
}: {
  show: Show;
  props: ExhibitProps;
  module: number | undefined;
}) {
  const installer = exhibit.machine.installer!;
  const draw = useCallback(
    ({ rect, write, colours }: Pen) => {
      void version;
      const { page, tables = [] } = modules[module ?? -1] ?? {};
      if (!page) return;
      rect({ x: 0, y: 0, w: PAGE.w, h: PAGE.h }, { stroke: colours.line });
      rect({ x: 0, y: 0, w: PAGE.w, h: 0.24 }, { fill: colours.text });
      write(
        page.title,
        { x: 0.05, y: 0, w: PAGE.w - 0.1, h: 0.24 },
        { size: 0.12, weight: 600, middle: true, colour: colours.board },
      );
      const added = modules.flatMap(({ adds }, i) =>
        adds && tables.some(({ name }) => name === adds.table) && installer.has(i, "menus")
          ? [adds.heading]
          : [],
      );
      [...page.columns, ...added].forEach((column, i) => {
        const y = 0.32 + i * 0.235;
        const own = i >= page.columns.length;
        rect({ x: 0.06, y, w: PAGE.w - 0.12, h: 0.2 }, { fill: colours.soft, round: 0.02 });
        write(
          column,
          { x: 0.1, y, w: PAGE.w - 0.2, h: 0.2 },
          {
            size: 0.105,
            weight: own ? 700 : 500,
            middle: true,
            colour: own ? colours.good : colours.text,
          },
        );
      });
    },
    [modules, module, installer, version],
  );
  return <Board w={PAGE.w} h={PAGE.h} draw={draw} skin={skin} />;
}

const crateShape = () => shapesGeometry([{ at: [0, 0, 0], size: [1, 1, 1], colour: "#ffffff" }]);

/** The modules as boxes in front of the wall. The one that is installed flies into it. */
function Crates({ exhibit, skin, show: { modules } }: ExhibitProps & { show: Show }) {
  const installer = exhibit.machine.installer!;
  const { width, depth } = exhibit;
  const crate = useMemo(() => crateShape(), []);
  const flown = useRef<number[]>([]);
  const step = 1.25;
  const x = useCallback((i: number) => (i - (modules.length - 1) / 2) * step, [modules.length]);

  const fly = (i: number, { matrix, colour }: One, delta: number) => {
    const isInside =
      installer.isInstalled(i) || (installer.plan.includes(i) && installer.now !== "undo");
    const wanted = isInside ? 1 : 0;
    const was = flown.current[i] ?? wanted;
    const way = isCalm() ? wanted : mix(was, wanted, ease(3.5, delta));
    const now = Math.abs(way - wanted) < 0.004 ? wanted : way;
    flown.current[i] = now;
    const size = CRATE * (1 - now);
    matrix
      .makeScale(size, size, size)
      .setPosition(
        mix(x(i), DATABASE.x + DATABASE.w / 2 - width / 2, now),
        PLATFORM.high + CRATE / 2 + now * 0.9 + Math.sin(now * Math.PI) * 0.5,
        mix(PLATFORM.z, -depth / 2 + 0.2, now),
      );
    colour.set(skin.exhibits.glow).lerp(new Color(skin.exhibits.accent), i / 3);
  };

  const names = useCallback(
    ({ rect, write, colours }: Pen) => {
      rect({ x: 0, y: 0, w: width - 1.6, h: STRIP }, { fill: colours.text });
      modules.forEach(({ name }, i) =>
        write(
          name,
          { x: x(i) + (width - 1.6) / 2 - step / 2, y: 0, w: step, h: STRIP },
          { size: 0.12, weight: 600, align: "center", middle: true, colour: colours.board },
        ),
      );
    },
    [modules, width, x],
  );
  return (
    <>
      <Board
        w={width - 1.6}
        h={STRIP}
        position={[0, PLATFORM.high / 2, PLATFORM.z + PLATFORM.deep / 2 + 0.006]}
        draw={names}
        skin={skin}
      />
      <Many
        count={modules.length}
        shape={crate}
        surface="satin"
        skin={skin}
        each={(i, one, { delta }) => fly(i, one, delta)}
      />
    </>
  );
}
