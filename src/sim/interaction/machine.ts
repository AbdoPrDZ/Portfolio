import type { ExhibitContent } from "../../city/exhibits.ts";
import type { ExhibitType } from "../../city/schema.ts";
import { createAutonomousCar, SITUATIONS } from "../exhibits/car.ts";
import { createInstaller } from "../exhibits/install.ts";
import { STEP } from "../loop.ts";
import { clamp } from "../space.ts";

// What can be done with an exhibit, without knowing how it looks. The panel and the 3D model both show the
// state of one machine, so they always agree.

export type Moves =
  | { kind: "none" }
  /** One of several things comes forward. Without `free` one of them always does. */
  | { kind: "pick"; count: number; free: boolean }
  /** Things are on or off. `needs` are those that have to be on first. */
  | { kind: "switch"; count: number; one: boolean; needs: number[][] }
  /** Something goes from station to station, and stays at each one for `wait` seconds. */
  | { kind: "travel"; count: number; loop: boolean; wait: number[] }
  /** Things are sent through a check. `passes` gives the answer for the limits that are set now. */
  | {
      kind: "send";
      count: number;
      limits: { count: number; start: number }[];
      passes(item: number, set: number[]): boolean;
    }
  /** Modules are installed into a database. `needs` are those that have to be there first. */
  | { kind: "install"; count: number; needs: number[][] }
  /** A car drives by itself on a track. */
  | { kind: "drive"; count: number };

/** Seconds from one station to the next, and from the start of a request to its answer. */
const LEG = 1.3;
const CHECK = 2.4;
/** Seconds to read a text, for somebody who takes their time. */
const reading = (text: string) => clamp(1 + text.split(/\s+/).length * 0.28, 1.6, 7);

/** Types that show something also without data of their own, so nothing is told, only moved. */
const PLAIN: Partial<Record<ExhibitType, Moves>> = {
  "flow-line": { kind: "travel", count: 4, loop: true, wait: [0.6, 0.6, 0.6, 0.6] },
  checkpoint: { kind: "send", count: 4, limits: [], passes: (item) => item % 2 === 0 },
  switchboard: { kind: "switch", count: 4, one: false, needs: [[], [], [], []] },
};

export function movesOf({ type, show }: Pick<ExhibitContent, "type" | "show">): Moves {
  if (!show) return PLAIN[type] ?? { kind: "none" };
  const pick = (count: number, free = false): Moves =>
    count > 1 || free ? { kind: "pick", count, free } : { kind: "none" };
  switch (show.type) {
    case "story-wall":
      return { kind: "none" };
    case "screen":
      return pick(show.views.length);
    case "object-with-callouts":
      return pick(show.callouts.length, true);
    case "layer-model":
      return pick(show.layers.length, true);
    case "comparison":
      return pick(show.sides.length);
    case "timeline":
      return pick(show.points.length);
    case "decision-wall":
      return pick(show.options.length, true);
    case "code-wall":
      return pick(show.samples.length);
    case "flow-line":
      return {
        kind: "travel",
        count: show.stations.length,
        loop: Boolean(show.loop),
        wait: show.stations.map(({ text }) => reading(text)),
      };
    case "switchboard":
      return {
        kind: "switch",
        count: show.options.length,
        one: show.choose === "one",
        needs: show.options.map(({ needs }) => needs ?? []),
      };
    case "module-install":
      return {
        kind: "install",
        count: show.modules.length,
        needs: show.modules.map(({ needs }) => needs ?? []),
      };
    case "autonomous-car":
      return { kind: "drive", count: SITUATIONS.length };
    case "checkpoint": {
      const { requests, limits = [] } = show;
      return {
        kind: "send",
        count: requests.length,
        limits: limits.map(({ values, start }) => ({ count: values.length, start })),
        passes: (item, set) => {
          const { passes, amounts = [] } = requests[item]!;
          return passes ?? amounts.every((amount, k) => amount <= limits[k]!.values[set[k]!]!);
        },
      };
    }
  }
}

export type Machine = ReturnType<typeof createMachine>;

export function createMachine(moves: Moves) {
  const count = moves.kind === "none" ? 0 : moves.count;
  /** The thing in front: a page, a station, a request. -1 while nothing is. */
  const isEmpty =
    moves.kind === "send" || moves.kind === "switch" || (moves.kind === "pick" && moves.free);
  let pick = isEmpty ? -1 : 0;
  let on: boolean[] = Array(count).fill(false);
  /** The answers of a check so far. */
  let answers: (boolean | null)[] = Array(count).fill(null);
  let set = moves.kind === "send" ? moves.limits.map(({ start }) => start) : [];
  let playing = false;
  /** How far the thing that travels is: from station to station, or from 0 to 1 through a check. */
  let way = 0;
  let waited = 0;
  let version = 0;
  const changed = () => void version++;
  /** Signature exhibits have rules of their own. */
  const installer = moves.kind === "install" ? createInstaller(moves.needs, changed) : null;
  const car = moves.kind === "drive" ? createAutonomousCar(changed) : null;

  const isOpen = (i: number) => i >= 0 && i < count;
  const last = count - 1;

  return {
    moves,
    installer,
    car,

    /** Brings one thing to the front. Choosing it again puts it back, where that is possible. */
    choose(i: number) {
      if (!isOpen(i)) return;
      if (moves.kind === "pick") pick = moves.free && pick === i ? -1 : i;
      else if (moves.kind === "travel") {
        pick = i;
        way = i;
        waited = 0;
      } else return;
      changed();
    },
    next() {
      const from = pick;
      if (moves.kind === "travel") this.choose(moves.loop ? (pick + 1) % count : pick + 1);
      else if (moves.kind === "pick" && pick < last) this.choose(pick + 1);
      return pick !== from;
    },
    back() {
      const from = pick;
      if (moves.kind === "travel" || moves.kind === "pick") {
        if (pick > 0) this.choose(pick - 1);
      }
      return pick !== from;
    },

    /** What an option still waits for. */
    missing: (i: number) => (moves.kind === "switch" ? moves.needs[i]!.filter((n) => !on[n]) : []),
    toggle(i: number) {
      if (moves.kind !== "switch" || !isOpen(i)) return false;
      if (!on[i] && moves.needs[i]!.some((n) => !on[n])) return false;
      const now = !on[i];
      on = moves.one ? on.map(() => false) : [...on];
      on[i] = now;
      // Whatever needed it goes off with it.
      for (let again = !now; again;) {
        again = false;
        moves.needs.forEach((needs, k) => {
          if (on[k] && needs.some((n) => !on[n])) {
            on[k] = false;
            again = true;
          }
        });
      }
      pick = now ? i : on.lastIndexOf(true);
      changed();
      return true;
    },

    play() {
      if (moves.kind !== "travel" || playing) return;
      if (!moves.loop && pick === last) this.choose(0);
      playing = true;
      changed();
    },
    pause() {
      if (!playing) return;
      playing = false;
      // It waits at a station, never between two.
      way = pick;
      changed();
    },

    /** Sends a request to the check. Its answer comes when it arrives there. */
    send(i: number) {
      if (moves.kind !== "send" || !isOpen(i)) return;
      pick = i;
      way = 0;
      answers = answers.map((answer, k) => (k === i ? null : answer));
      playing = true;
      changed();
    },
    /** Sets a limit. Earlier answers do not count any more. */
    limit(which: number, value: number) {
      if (moves.kind !== "send" || value < 0 || value >= (moves.limits[which]?.count ?? 0)) return;
      set = set.map((old, k) => (k === which ? value : old));
      answers = answers.map(() => null);
      pick = -1;
      playing = false;
      way = 0;
      changed();
    },

    step(seconds = STEP) {
      installer?.step(seconds);
      car?.step(seconds);
      if (!playing) return;
      if (moves.kind === "send") {
        const before = way;
        way = Math.min(1, way + seconds / CHECK);
        if (before < 0.5 && way >= 0.5) {
          answers = answers.map((old, k) => (k === pick ? moves.passes(k, set) : old));
          changed();
        }
        if (way === 1) {
          playing = false;
          changed();
        }
      } else if (moves.kind === "travel") {
        if (waited < moves.wait[pick]!) {
          waited += seconds;
          return;
        }
        if (pick === last && !moves.loop) {
          playing = false;
          changed();
          return;
        }
        way += seconds / LEG;
        if (way >= pick + 1) {
          pick = (pick + 1) % count;
          way = pick;
          waited = 0;
          changed();
        }
      }
    },

    get pick() {
      return pick;
    },
    get on() {
      return on;
    },
    get answers() {
      return answers;
    },
    get set() {
      return set;
    },
    get playing() {
      return playing;
    },
    /** Changes in every step, so it is read for each picture and never kept. */
    get way() {
      return way;
    },
    /** Grows with every change that a person can read. */
    get version() {
      return version;
    },
  };
}
