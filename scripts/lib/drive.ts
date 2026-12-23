import type { Leg, View } from "./route.ts";

// These functions run in the page, so each of them brings everything it needs. The page gives `game` and `view`
// to scripts, without a type.
/* eslint-disable @typescript-eslint/no-explicit-any */

export type Cost = {
  name: string;
  /** The hour of the day at which it was slowest. */
  hour: number;
  /** Milliseconds that the graphics card worked for one picture. */
  card: number;
  calls: number;
  triangles: number;
};

/**
 * From now on the graphics card says how long it works on each picture. The time between two pictures would say
 * little: it also has everything that other programs do.
 */
export function timeCard() {
  const page = window as any;
  const { gl: renderer } = page.view;
  const gl: WebGL2RenderingContext = renderer.getContext();
  const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  if (!timer) throw new Error("This browser does not tell the time of the graphics card");
  page.times = [];
  const waiting: WebGLQuery[] = [];
  const render = renderer.render.bind(renderer);
  renderer.render = (scene: unknown, camera: unknown) => {
    // The far shadows are drawn on their own, only when the sun has moved.
    if (camera !== page.view.camera) return render(scene, camera);
    const query = gl.createQuery()!;
    gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    render(scene, camera);
    gl.endQuery(timer.TIME_ELAPSED_EXT);
    waiting.push(query);
    while (waiting[0] && gl.getQueryParameter(waiting[0], gl.QUERY_RESULT_AVAILABLE)) {
      const done = waiting.shift()!;
      if (!gl.getParameter(timer.GPU_DISJOINT_EXT))
        page.times.push(gl.getQueryParameter(done, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(done);
    }
  };
}

/** Noon, a low sun shortly before it sets, and night. */
export function hoursToday(): number[] {
  const { clock } = (window as any).game;
  return [clock.noon, clock.hoursAt((4 * Math.PI) / 180)?.[1] ?? 18, (clock.noon + 9) % 24];
}

/**
 * Stands at each place until everything there is loaded, and looks at it at each hour. Of the times of a place it
 * takes the middle one, and of its hours the slowest.
 */
export async function lookAround({
  views,
  hours,
}: {
  views: View[];
  hours: number[];
}): Promise<Cost[]> {
  const { game, view, times } = window as any;
  const picture = () => new Promise<number>(requestAnimationFrame);
  const middle = (all: number[]) => all.sort((a, b) => a - b)[Math.floor(all.length / 2)]!;
  const costs = views.map(({ name }): Cost => ({
    name,
    hour: 0,
    card: 0,
    calls: 0,
    triangles: 0,
  }));
  for (const hour of hours) {
    game.clock.choose(hour, true);
    for (const [i, { at, heading }] of views.entries()) {
      game.teleport({ at: { ...at, y: at.y + 0.02 }, heading });
      let shown = game.streaming.shown;
      let end = performance.now() + 250;
      while (performance.now() < end) {
        await picture();
        if (game.guide?.asks) game.guide.choose("stop");
        if (game.streaming.shown === shown) continue;
        shown = game.streaming.shown;
        // Windows need 0.6 s to become clear.
        end = performance.now() + 700;
      }
      times.length = 0;
      // Enough for a middle one, and never endless.
      const start = performance.now();
      while (times.length < 25 && performance.now() - start < 1500) await picture();
      const cost = costs[i]!;
      const card = middle(times);
      const { calls, triangles } = view.gl.info.render;
      if (card > cost.card) Object.assign(cost, { card, hour });
      cost.calls = Math.max(cost.calls, calls);
      cost.triangles = Math.max(cost.triangles, triangles);
    }
  }
  return costs;
}

export type Sample = {
  leg: string;
  ms: number;
  calls: number;
  triangles: number;
  programs: number;
};

/** The names of all programs that there are now. A late one is then not only a number. */
export const programNames = () =>
  (window as any).view.gl.info.programs.map(
    ({ name, cacheKey }: { name: string; cacheKey: string }) =>
      `${name} ${cacheKey.slice(-60).replaceAll(/\s+/g, " ")}`,
  ) as string[];

/** Walks and rides along a route like a person, and writes down every picture. */
export async function visit(route: Leg[]): Promise<{ samples: Sample[]; stuck: string | null }> {
  const { game, view } = window as any;
  const samples: Sample[] = [];
  let leg = "";
  let last = await new Promise<number>(requestAnimationFrame);
  const key = (code: string, down: boolean) =>
    window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code }));
  const picture = () =>
    new Promise<number>((done) =>
      requestAnimationFrame((now) => {
        const { calls, triangles } = view.gl.info.render;
        const programs = view.gl.info.programs.length;
        samples.push({ leg, ms: now - last, calls, triangles, programs });
        const seconds = (now - last) / 1000;
        last = now;
        done(seconds);
      }),
    );
  const feet = () => game.player.view().at;
  const turn = (to: { x: number; z: number }, seconds: number) => {
    const { x, z } = feet();
    const wanted = Math.atan2(to.x - x, to.z - z);
    let off = (wanted - game.camera.heading) % (Math.PI * 2);
    if (off > Math.PI) off -= Math.PI * 2;
    if (off < -Math.PI) off += Math.PI * 2;
    const most = 5 * seconds;
    game.camera.reset(game.camera.heading + Math.max(-most, Math.min(most, off)));
    return Math.abs(off);
  };
  const walk = async (to: { x: number; z: number }, near: number) => {
    let time = 0;
    for (;;) {
      const { x, z } = feet();
      const far = Math.hypot(to.x - x, to.z - z);
      if (far < near) break;
      const seconds = await picture();
      const off = turn(to, seconds);
      key("KeyW", off < 0.6 || far > 3);
      key("ShiftLeft", far > 12);
      time += seconds;
      if (time > 60) throw new Error(`${leg}: stuck at ${JSON.stringify(feet())}`);
    }
    key("KeyW", false);
    key("ShiftLeft", false);
  };
  const until = async (test: () => boolean) => {
    for (let time = 0; !test(); time += await picture()) {
      if (time > 40) throw new Error(`${leg}: waited too long at ${JSON.stringify(feet())}`);
    }
  };

  try {
    const [first] = route;
    if (first && "walk" in first) {
      const [from, to] = first.walk;
      const heading = Math.atan2(to!.x - from!.x, to!.z - from!.z);
      game.teleport({ at: { ...from!, y: from!.y + 0.02 }, heading });
      // What was loaded before the jump has to be gone.
      await new Promise((done) => setTimeout(done, 5000));
      last = await new Promise<number>(requestAnimationFrame);
    }
    for (const part of route) {
      leg = part.name;
      if ("walk" in part) {
        for (const [i, to] of part.walk.entries()) {
          await walk(to, i === part.walk.length - 1 ? 0.35 : 0.7);
          // This visitor looks around alone.
          if (game.guide?.asks) game.guide.choose("stop");
        }
        if (part.look) {
          for (let time = 0; time < 0.8;) {
            const seconds = await picture();
            turn(part.look, seconds);
            time += seconds;
          }
        }
        continue;
      }
      const elevator = game.elevators.find((one: any) => one.spot.id === part.ride);
      const from = elevator.spot.floors.find(
        (floor: any) => Math.abs(floor.y - feet().y) < 0.5,
      )?.level;
      elevator.call(from);
      await until(() => {
        if (elevator.state === "idle") elevator.call(from);
        return elevator.state === "open" && elevator.level === from;
      });
      await walk(part.inside, 0.3);
      elevator.call(part.to);
      await until(() => elevator.state === "open" && elevator.level === part.to);
      await walk(part.out, 0.35);
    }
    return { samples, stuck: null };
  } catch (error) {
    key("KeyW", false);
    key("ShiftLeft", false);
    return { samples, stuck: String(error) };
  }
}

/**
 * Moves along a way much faster than anybody can run, and writes down every picture. What loads in time here loads
 * in time for every visitor.
 */
export async function glide({
  way,
  speed,
}: {
  way: { x: number; y: number; z: number }[];
  speed: number;
}): Promise<Sample[]> {
  const { game, view } = window as any;
  const samples: Sample[] = [];
  let last = await new Promise<number>(requestAnimationFrame);
  let heading = game.camera.heading;
  for (let i = 1; i < way.length; i++) {
    const [from, to] = [way[i - 1]!, way[i]!];
    const long = Math.hypot(to.x - from.x, to.z - from.z);
    const wanted = Math.atan2(to.x - from.x, to.z - from.z);
    for (let walked = 0; walked < long;) {
      const now = await new Promise<number>(requestAnimationFrame);
      const seconds = (now - last) / 1000;
      const { calls, triangles } = view.gl.info.render;
      const programs = view.gl.info.programs.length;
      samples.push({ leg: "the lap", ms: now - last, calls, triangles, programs });
      last = now;
      walked = Math.min(long, walked + speed * Math.min(seconds, 0.1));
      let off = (wanted - heading) % (Math.PI * 2);
      if (off > Math.PI) off -= Math.PI * 2;
      if (off < -Math.PI) off += Math.PI * 2;
      heading += off * Math.min(1, seconds * 4);
      const part = walked / long;
      game.teleport({
        // The game puts everybody on the ground, however high it is there.
        at: { x: from.x + (to.x - from.x) * part, y: -99, z: from.z + (to.z - from.z) * part },
        heading,
      });
    }
  }
  return samples;
}

/**
 * Jumps to each place for a moment, and then to a place where nothing is near. There the seconds after which things
 * are freed pass at once.
 */
export async function jumpTo({ views, away }: { views: Omit<View, "name">[]; away: View }) {
  const { game } = window as any;
  const wait = (seconds: number) => new Promise((done) => setTimeout(done, seconds * 1000));
  for (const { at, heading } of views) {
    game.teleport({ at: { ...at, y: at.y + 0.02 }, heading });
    await wait(0.15);
  }
  game.teleport(away);
  await wait(0.1);
  for (let i = 0; i < 3; i++) {
    game.streaming.frame(5, { at: away.at, building: null, cabin: null });
  }
  if (game.streaming.shown.length) throw new Error(`Still there: ${game.streaming.shown}`);
  // Windows become dark first, and then everything behind them goes.
  await wait(1);
}

/** What is on the graphics card now. */
export function memoryOf() {
  const { geometries, textures } = (window as any).view.gl.info.memory;
  return { geometries, textures } as { geometries: number; textures: number };
}
