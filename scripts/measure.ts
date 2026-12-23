// Measures in a real browser what the city costs, and compares it with the budgets:
//   npm run build && npm run build:try && npm run measure
//   npm run measure -- b1          one building instead of the streets
//   npm run measure -- b1 --all    every floor and every exhibit of it
//   npm run measure -- city --open           the streets with every building open, also unfinished ones
//   npm run measure -- city --only=work      one part: work, way or memory
//
// Three parts, one after another, because they would disturb each other:
//
//   work     The visitor stands at many places, at noon, at sunset and at night. The graphics card says how long it
//            works on a picture, so other programs hardly change the numbers. The limit of the screen is off, or
//            the card would save power and work slowly.
//   way      The limit is on, as for a visitor, who walks a route. Every picture that comes too late is seen.
//   memory   Ten laps or visits. Nothing may be left of them.
//
// Nothing else should run beside it. The report is written to `test-results/`. The numbers belong to the computer
// they come from.

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { join } from "node:path";
import type { Browser } from "@playwright/test";
import { cardOf, counting, downloads, enter, heapOf, launch, serve } from "./lib/browser.ts";
import {
  glide,
  hoursToday,
  jumpTo,
  lookAround,
  memoryOf,
  programNames,
  timeCard,
  visit,
  type Sample,
} from "./lib/drive.ts";
import { doorsOfCity, lapOfCity, viewsIn, viewsOfCity, visitTo, type View } from "./lib/route.ts";

const root = join(import.meta.dirname, "..");
const given = process.argv.slice(2);
const WHAT = given.find((one) => !one.startsWith("-")) ?? "city";
const only = given.find((one) => one.startsWith("--only="))?.slice(7);
const all = given.includes("--all");
const open = given.includes("--open");
const does = (part: "work" | "way" | "memory") => !only || only === part;

const ROUNDS = 10;
/** Metres in a second on the lap: five times as fast as anybody runs, and for the memory much faster. */
const LAP = { timed: 45, quick: 600 };
/**
 * With the limit of the screen on, a picture never takes less than this. So the slow time cannot show how much is
 * left: it only shows that at most one picture in 100 came too late.
 */
const SCREEN = 1000 / 60;
/** The browser gives these times a little too long or too short. */
const ROUNDING = 0.2;

/** The interim budget of the blueprint. */
const LIMITS = {
  // A quarter is left for what the browser and other programs do.
  "typical picture (ms)": SCREEN * 0.75,
  // The worst place may need the whole time, but never more.
  "picture at the busiest place (ms)": SCREEN,
  "slow picture on the way, 1 in 100 (ms)": SCREEN + ROUNDING,
  "programs that come late": 0,
  "draw calls": 140,
  "triangles (thousands)": 700,
  "download before walking (MB)": 10,
  "download on the way (MB)": 3.5,
  "shapes and pictures left after ten rounds": 0,
  "memory after ten rounds (% more)": 10,
} as const;

const PORTS = { try: 3230, real: 3231 };

const mean = (numbers: number[]) => numbers.reduce((sum, one) => sum + one, 0) / numbers.length;
const share = (sorted: number[], part: number) =>
  sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * part))]!;
const round = (value: number, digits = 1) => Number(value.toFixed(digits));

for (const folder of [".next", ".next-try"]) {
  if (existsSync(join(root, folder, "BUILD_ID"))) continue;
  console.error(`${folder} is missing. Run: npm run build && npm run build:try`);
  process.exit(1);
}

const city = WHAT === "city";
const views: View[] = city ? viewsOfCity() : viewsIn(WHAT);
const url = `http://localhost:${PORTS.try}/dev/city${open ? "?all" : ""}`;
/** On the grass between two districts, where no building is near. */
const away: View = { name: "away", at: { x: 0, y: 0.02, z: -200 }, heading: 0 };

const values: Partial<Record<keyof typeof LIMITS, number>> = {};
const report: Record<string, unknown> = { what: WHAT, computer: cpus()[0]!.model.trim() };

async function work(browser: Browser) {
  const page = await enter(browser, url);
  report.card = await cardOf(page);
  await page.evaluate(timeCard);
  const costs = await page.evaluate(lookAround, { views, hours: await page.evaluate(hoursToday) });
  console.table(
    costs.map(({ name, hour, card, calls, triangles }) => ({
      place: name,
      "card (ms)": round(card),
      "slowest at": round(hour),
      calls,
      "triangles (k)": Math.round(triangles / 1000),
    })),
  );
  report.places = costs;
  const times = costs.map(({ card }) => card);
  values["typical picture (ms)"] = mean(times);
  values["picture at the busiest place (ms)"] = Math.max(...times);
  values["draw calls"] = Math.max(...costs.map(({ calls }) => calls));
  values["triangles (thousands)"] = Math.max(...costs.map(({ triangles }) => triangles)) / 1000;
}

async function way(browser: Browser) {
  const page = await enter(browser, url);
  const fetched = await counting(page);
  const known = await page.evaluate(programNames);
  let samples: Sample[];
  if (city) samples = await page.evaluate(glide, { way: lapOfCity(), speed: LAP.timed });
  else {
    const result = await page.evaluate(visit, visitTo(WHAT, all));
    if (result.stuck) throw new Error(result.stuck);
    samples = result.samples;
  }
  const times = samples.map(({ ms }) => ms).sort((a, b) => a - b);
  const late = samples.filter(({ ms }) => ms > SCREEN * 1.2);
  console.log(
    `On the way: ${times.length} pictures, ${late.length} late, the longest ${round(times.at(-1)!)} ms.`,
  );
  for (const { leg, ms } of late.slice(0, 12)) console.log(`  late: ${leg}, ${round(ms)} ms`);
  report.way = { pictures: times.length, late: late.map(({ leg, ms }) => ({ leg, ms })) };
  values["slow picture on the way, 1 in 100 (ms)"] = share(times, 0.99);
  values["programs that come late"] =
    Math.max(...samples.map(({ programs }) => programs)) - samples[0]!.programs;
  const added = (await page.evaluate(programNames)).filter((name) => !known.includes(name));
  for (const name of added) console.log(`  a program that came late: ${name}`);
  const most = (name: "draw calls" | "triangles (thousands)", value: number) =>
    (values[name] = Math.max(values[name] ?? 0, value));
  most("draw calls", Math.max(...samples.map(({ calls }) => calls)));
  most("triangles (thousands)", Math.max(...samples.map(({ triangles }) => triangles)) / 1000);
  values["download on the way (MB)"] = fetched();
}

async function memory(browser: Browser) {
  const page = await enter(browser, url);
  const stands = city ? doorsOfCity(open) : views;
  const rounds = [];
  // The first round fills what stays for ever.
  for (let i = 0; i <= ROUNDS; i++) {
    if (city) await page.evaluate(glide, { way: lapOfCity(), speed: LAP.quick });
    await page.evaluate(jumpTo, { views: stands, away });
    rounds.push({ ...(await page.evaluate(memoryOf)), heap: await heapOf(page) });
  }
  const [first, last] = [rounds[0]!, rounds.at(-1)!];
  report.memory = rounds;
  console.log(
    `After 1 round: ${first.geometries} shapes, ${first.textures} pictures, ${first.heap} MB. After ${ROUNDS} more: ${last.geometries}, ${last.textures}, ${last.heap} MB.`,
  );
  values["shapes and pictures left after ten rounds"] =
    Math.max(0, last.geometries - first.geometries) + Math.max(0, last.textures - first.textures);
  values["memory after ten rounds (% more)"] = (last.heap / first.heap - 1) * 100;
}

const servers = await Promise.all([serve(PORTS.try, { TRY: "1" }), serve(PORTS.real, {})]);
let failed = true;
const browsers: Browser[] = [];
const start = async (...more: string[]) => {
  const browser = await launch(...more);
  browsers.push(browser);
  return browser;
};
try {
  if (does("work")) {
    const browser = await start("--disable-frame-rate-limit", "--disable-gpu-vsync");
    await work(browser);
    await browser.close();
  }
  if (does("way")) {
    const browser = await start();
    await way(browser);
    await browser.close();
  }
  if (does("memory")) {
    // Times do not matter any more, so the downloads can be counted at the same time.
    const browser = await start();
    const [real] = await Promise.all([
      downloads(await start(), `http://localhost:${PORTS.real}/city`),
      memory(browser),
    ]);
    values["download before walking (MB)"] = real.before;
    report.downloads = real;
  }
  const lines = Object.entries(LIMITS).flatMap(([what, limit]) => {
    const value = values[what as keyof typeof LIMITS];
    if (value === undefined) return [];
    return [{ what, value: round(value, 2), limit: round(limit, 2), ok: value <= limit }];
  });
  console.log(`${WHAT} in 1920 x 1080 on ${report.computer}, ${report.card ?? ""}`);
  console.table(lines);
  failed = lines.some(({ ok }) => !ok);
  mkdirSync(join(root, "test-results"), { recursive: true });
  writeFileSync(
    join(root, `test-results/measure-${WHAT}.json`),
    JSON.stringify({ ...report, lines }, null, 2),
  );
} finally {
  for (const browser of browsers) await browser.close();
  for (const server of servers) server.kill();
}
process.exit(failed ? 1 : 0);
