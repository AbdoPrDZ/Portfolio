import { examples } from "@/app/dev/exhibits/_parts/examples";
import { buildings } from "@/city/data/buildings/index";
import { contentOf, type ExhibitContent } from "@/city/exhibits";
import { exhibitsIn } from "@/city/places";
import { showSchema, type Show } from "@/content/schema";
import { projects } from "@/content/projects/index";
import type { ExhibitPlace } from "@/sim/interaction/exhibits";
import { createMachine, movesOf } from "@/sim/interaction/machine";
import { buildingLevel } from "@/sim/levels/buildings";
import { groundDistance, vec } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet, hold, play } from "../support/play";

const machineOf = (show: Show) => createMachine(movesOf({ type: show.type, show }));
const run = (machine: ReturnType<typeof createMachine>, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) machine.step();
};
const station = (title: string) => ({ title, text: "Two words." });

describe("the installation of modules", () => {
  // As in the tower: stock, sale (needs stock), sale_margin (needs sale), and one that brings only data.
  const start = () => {
    const show = contentOf(
      "b1.2.install.module",
      exhibitsIn(buildings.find(({ id }) => id === "b1")!).find(
        ({ id }) => id === "b1.2.install.module",
      )!.exhibit,
    ).show!;
    const machine = machineOf(show);
    const installer = machine.installer!;
    return { machine, installer, all: () => [0, 1, 2, 3].map((i) => installer.isInstalled(i)) };
  };
  const [stock, sale, margin, algeria] = [0, 1, 2, 3];

  it("installs what a module needs together with it, and builds the pages before the tables", () => {
    const { machine, installer, all } = start();
    expect(installer.isEmpty).toBe(true);
    installer.install(sale);
    expect(installer.plan).toEqual([stock, sale]);
    const seen: string[] = [];
    for (let i = 0; i < 60 * 12 && installer.busy; i++) {
      if (seen.at(-1) !== installer.now) seen.push(installer.now!);
      // Nothing is in the database while the pages are being built.
      if (installer.now === "pages") expect(installer.has(sale, "tables")).toBe(false);
      else expect(installer.has(stock, "pages")).toBe(true);
      machine.step();
    }
    expect(seen).toEqual(["pages", "tables", "rows", "menus"]);
    expect(installer.result).toBe("installed");
    expect(all()).toEqual([true, true, false, false]);
  });

  it("undoes the whole transaction when a step fails, and leaves only the built pages", () => {
    const { machine, installer, all } = start();
    installer.letFail(true);
    installer.install(margin);
    expect(installer.plan).toEqual([stock, sale, margin]);
    let hadTables = false;
    for (let i = 0; i < 60 * 14 && installer.busy; i++) {
      hadTables ||= installer.has(sale, "tables");
      machine.step();
    }
    expect(hadTables).toBe(true);
    expect(installer.result).toBe("undone");
    expect(all()).toEqual([false, false, false, false]);
    for (const part of ["tables", "rows", "menus"] as const) {
      expect(installer.has(sale, part)).toBe(false);
    }
    expect(installer.has(sale, "pages")).toBe(true);
    expect(installer.isEmpty).toBe(false);
    // The second try succeeds.
    installer.letFail(false);
    installer.install(margin);
    run(machine, 12);
    expect(all()).toEqual([true, true, true, false]);
  });

  it("does one thing at a time, and begins again with a new database", () => {
    const { machine, installer, all } = start();
    installer.install(algeria);
    expect(installer.install(stock)).toBe(false);
    installer.startAgain();
    installer.letFail(true);
    expect(installer.fails).toBe(false);
    run(machine, 12);
    expect(all()).toEqual([false, false, false, true]);
    // Installing it once more changes nothing.
    expect(installer.install(algeria)).toBe(false);
    installer.startAgain();
    expect(all()).toEqual([false, false, false, false]);
    expect(installer.isEmpty).toBe(true);
  });
});

describe("the machine of an exhibit", () => {
  it("lets something travel from station to station, and waits where it is stopped", () => {
    const line = machineOf({
      type: "flow-line",
      travels: "An order",
      stations: ["one", "two", "three"].map(station),
    });
    run(line, 5);
    expect(line.pick).toBe(0);
    line.play();
    run(line, 2.2);
    expect(line.pick).toBe(0);
    expect(line.way).toBeGreaterThan(0);
    line.pause();
    expect(line.way).toBe(0);
    line.play();
    run(line, 30);
    expect(line.pick).toBe(2);
    expect(line.playing).toBe(false);
    // Once more from the start.
    line.play();
    expect(line.pick).toBe(0);
    line.next();
    line.next();
    expect(line.next()).toBe(false);
    expect(line.back()).toBe(true);
    expect(line.pick).toBe(1);
  });

  it("goes round and round on a loop", () => {
    const line = machineOf({
      type: "flow-line",
      travels: "A question",
      loop: true,
      stations: ["one", "two", "three"].map(station),
    });
    line.play();
    const seen = new Set<number>();
    for (let i = 0; i < 40; i++) {
      run(line, 1);
      seen.add(line.pick);
    }
    expect(line.playing).toBe(true);
    expect([...seen].sort()).toEqual([0, 1, 2]);
  });

  it("starts nothing before what it needs, and stops it together with that", () => {
    const board = machineOf({
      type: "switchboard",
      choose: "many",
      nothing: "Nothing runs.",
      options: [
        { title: "Database", result: "Healthy." },
        { title: "Application", result: "Answers.", needs: [0] },
        { title: "Page", result: "Opens.", needs: [1] },
      ],
    });
    expect(board.toggle(1)).toBe(false);
    expect(board.missing(1)).toEqual([0]);
    for (const i of [0, 1, 2]) expect(board.toggle(i)).toBe(true);
    expect(board.on).toEqual([true, true, true]);
    board.toggle(0);
    expect(board.on).toEqual([false, false, false]);
    expect(board.pick).toBe(-1);
  });

  it("allows one option at a time where only one makes sense", () => {
    const board = machineOf({
      type: "switchboard",
      choose: "one",
      nothing: "Choose a model.",
      options: [
        { title: "One", result: "1" },
        { title: "Two", result: "2" },
      ],
    });
    board.toggle(0);
    board.toggle(1);
    expect(board.on).toEqual([false, true]);
    expect(board.pick).toBe(1);
  });

  it("decides about a request with the limits of the visitor", () => {
    const check = machineOf({
      type: "checkpoint",
      rules: ["Each limit counts."],
      limits: [
        { title: "Client", values: [100, 500], start: 0 },
        { title: "Company", values: [300, 900], start: 1 },
      ],
      requests: [
        { title: "Small", amounts: [80, 80], yes: "Fits.", no: "Too much." },
        { title: "Large", amounts: [400, 400], yes: "Fits.", no: "Too much." },
      ],
    });
    check.send(1);
    run(check, 1);
    expect(check.answers).toEqual([null, null]);
    run(check, 3);
    expect(check.answers).toEqual([null, false]);
    expect(check.playing).toBe(false);
    check.limit(0, 1);
    expect(check.answers).toEqual([null, null]);
    check.send(1);
    run(check, 3);
    check.limit(1, 7);
    expect(check.answers).toEqual([null, true]);
  });

  it("shows the real choice only after the visitor has chosen", () => {
    const wall = machineOf({
      type: "decision-wall",
      options: [
        { title: "A", text: "a" },
        { title: "B", text: "b" },
      ],
      chosen: 1,
      reason: "Because.",
    });
    expect(wall.pick).toBe(-1);
    wall.choose(0);
    expect(wall.pick).toBe(0);
  });
});

describe("what an exhibit tells", () => {
  const all = buildings.flatMap((building) =>
    exhibitsIn(building).map(({ id, exhibit }) => ({
      id,
      exhibit,
      content: contentOf(id, exhibit),
    })),
  );

  it("has a title and a text for each of the 112 exhibits", () => {
    expect(all).toHaveLength(112);
    for (const { id, content } of all) {
      expect(content.title, id).not.toBe(id);
      expect(content.text || content.show, id).toBeTruthy();
    }
  });

  it("is only the general description for a limited project", () => {
    const limited = all.filter(({ content }) => content.limited);
    expect(limited.length).toBeGreaterThan(8);
    for (const { id, exhibit, content } of limited) {
      const approved = projects
        .filter((project) => exhibit.about.includes(project.id))
        .flatMap(({ name, summary }) => [name, summary]);
      const told = [
        content.text,
        ...(content.show?.type === "story-wall"
          ? content.show.panels.flatMap(({ title, text }) => [title, text])
          : []),
      ].filter(Boolean);
      for (const text of told) expect(approved, id).toContain(text);
      expect(
        content.title.split(", ").every((name) => approved.includes(name)),
        id,
      ).toBe(true);
      expect(content.media).toEqual([]);
      expect(content.basis).toBe("concept");
    }
  });

  it("never takes other words for a limited project, even when somebody writes them", () => {
    const { id, exhibit } = all.find(({ content }) => content.limited)!;
    const leak = { [id]: { title: "Secret", text: "Details" } };
    expect(JSON.stringify(contentOf(id, exhibit, leak))).not.toMatch(/Secret|Details/);
  });
});

it("keeps the examples of the gallery within the rules for real data", () => {
  for (const { id, content } of examples.flat()) {
    if (content.show) expect(() => showSchema.parse(content.show), id).not.toThrow();
  }
});

describe("a visitor in front of exhibits", () => {
  const content: ExhibitContent = {
    type: "timeline",
    title: "Years",
    text: "Some years.",
    basis: "concept",
    limited: false,
    projects: [],
    media: [],
  };
  const exhibit = (id: string, x: number, z = 0): ExhibitPlace => ({
    id,
    at: vec(x, 0, z),
    heading: 0,
    width: 4,
    depth: 0.6,
    height: 2.8,
    content: { ...content, title: id },
  });
  const hall = (x: number, z: number, places = [exhibit("left", -2.5), exhibit("right", 2.5)]) =>
    play({
      solids: [{ kind: "ground", at: vec(0, -0.5, 0), size: vec(60, 1, 60) }],
      draw: [],
      start: { at: vec(x, 0, z), heading: Math.PI },
      exhibits: places,
    });

  it("is offered the one in front of them when two stand side by side", async () => {
    for (const [x, id] of [
      [-3, "left"],
      [-0.7, "left"],
      [0.7, "right"],
      [4, "right"],
    ] as const) {
      const game = await hall(x, 2.4);
      expect(game.offer?.id, `at ${x}`).toBe(id);
    }
  });

  it("is offered the one they look at when they stand between two", async () => {
    const places = [exhibit("ahead", 0, -2.5), { ...exhibit("behind", 0, 2.5), heading: Math.PI }];
    const game = await hall(0, 0, places);
    expect(game.offer?.id).toBe("ahead");
    game.teleport({ at: vec(), heading: 0 });
    expect(game.offer?.id).toBe("behind");
  });

  it("is offered nothing from behind or from far away", async () => {
    const game = await hall(2.5, 6);
    expect(game.offer).toBeNull();
    game.teleport({ at: vec(2.5, 0, -1), heading: 0 });
    expect(game.offer).toBeNull();
  });

  it("stands still while they read, sees all of it, and walks on afterwards", async () => {
    const game = await hall(2, 2.6);
    game.interact();
    expect(game.reading?.id).toBe("right");
    expect(game.offer).toBeNull();
    const before = feet(game);
    hold(game, { y: 1, run: true, jump: true }, 2);
    expect(groundDistance(feet(game), before)).toBeLessThan(1e-6);
    expect(feet(game).y).toBeCloseTo(0, 5);
    expect(game.camera.near).toBe(1);
    // Straight in front, and all four metres fit in the picture.
    const { at, target } = game.camera;
    expect(at.x).toBeCloseTo(2.5, 1);
    expect(target.z).toBeLessThan(at.z);
    expect((at.z - 0.3) * Math.tan((55 * Math.PI) / 360) * (16 / 9)).toBeGreaterThan(2);

    game.close();
    hold(game, { y: -1 }, 1);
    expect(game.camera.near).toBe(0);
    expect(feet(game).z).toBeGreaterThan(before.z + 1);
  });

  it("leaves room for the panel beside the exhibit", async () => {
    const game = await hall(2.5, 2.6);
    game.camera.fit({ right: 0.4 });
    game.interact();
    hold(game, {}, 2);
    const { at } = game.camera;
    const wide = Math.tan((55 * Math.PI) / 360) * (16 / 9) * (at.z - 0.3);
    // The right edge of the exhibit is left of the panel, and the left edge is on the screen.
    expect((4.5 - at.x) / wide).toBeLessThan(0.2);
    expect((0.5 - at.x) / wide).toBeGreaterThan(-1);
  });
});

it("offers every exhibit of a building to somebody who stands where the kit puts them", async () => {
  for (const building of buildings) {
    const level = buildingLevel(building);
    const game = await play(level);
    const { layout } = level.buildings![0]!;
    for (const { id, stand } of layout.bays) {
      game.teleport(stand);
      expect(game.offer?.id, id).toBe(id);
    }
  }
});
