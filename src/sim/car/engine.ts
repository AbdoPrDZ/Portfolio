import { STEP } from "../loop.ts";
import { clamp, ease, mix } from "../space.ts";

/** Turns for each minute: where it rests, and the most that its driver asks for. */
export const TURNS = { idle: 850, most: 6200 };

/**
 * How fast the car goes in each gear at the highest turns, in metres per second. The game accelerates three times as
 * fast as a real car, so it has fewer gears than one: otherwise it would change them twice in a second.
 */
const GEARS = [15.5, 25, 38.5, 59, 84];
/** At these turns the next gear comes, and the one before: first when it rolls calmly, then when it pulls. */
const UP = { calm: 2300, full: 5900 };
const DOWN = { calm: 1250, full: 3600 };
/** Seconds that a change of gears takes, and that lie between two of them. */
const CHANGE = 0.17;
const APART = 0.5;
/** While the car hardly moves the engine already turns faster, as with every automatic gearbox. */
const SLIPS = 1750;
/** Wheels that slide let it turn faster, too. */
const SPINS = 1300;
/** Seconds from the key to the first fire, and until it runs by itself. */
export const START = { fires: 0.55, runs: 1.25 };
const FLARE = 1550;
/** Seconds until it stands still. */
const STOPS = 0.7;

export type EngineState = "off" | "starts" | "runs" | "stops";
export type Drives = {
  speed: number;
  /** From 0 to 1, or null when nobody drives: then the change of the speed tells how much it works. */
  gas: number | null;
  boost: boolean;
  /** Its wheels do not turn. */
  locked: boolean;
  /** How much the rear wheels slide, from 0 to 1. */
  slides: number;
};

export type Engine = ReturnType<typeof createEngine>;

/** The engine and its gears. They only follow the car: nothing here changes how it drives. */
export function createEngine() {
  let state: EngineState = "off";
  let since = 0;
  let rpm = 0;
  let gear = 0;
  let sinceChange = 1;
  /** How hard it works, smoothly, and what is heard of that: during a change of gears that is less. */
  let works = 0;
  let load = 0;
  let last = 0;
  let pushes = 0;

  const inGear = (speed: number, one = gear) => (speed / GEARS[one]!) * TURNS.most;

  function changes(speed: number) {
    sinceChange += STEP;
    if (sinceChange < APART) return;
    const now = inGear(speed);
    if (gear < GEARS.length - 1 && now > mix(UP.calm, UP.full, works)) gear++;
    else if (gear > 0 && now < mix(DOWN.calm, DOWN.full, works)) gear--;
    else return;
    sinceChange = 0;
  }

  return {
    get state() {
      return state;
    },
    get rpm() {
      return rpm;
    },
    /** From 0, when the car pushes the engine, to 1. */
    get load() {
      return load;
    },
    /** The first is 1. */
    get gear() {
      return gear + 1;
    },
    /** How much of its own sound there is, from 0 to 1: while it starts, somebody hears the starter. */
    get on() {
      if (state === "runs") return 1;
      if (state === "starts")
        return clamp((since - START.fires) / (START.runs - START.fires), 0, 1);
      return state === "stops" ? clamp(1 - since / (STOPS * 0.8), 0, 1) : 0;
    },

    start() {
      if (state === "runs") return;
      state = "starts";
      since = rpm = works = load = gear = 0;
    },
    stop() {
      if (state === "off" || state === "stops") return;
      state = "stops";
      since = 0;
    },
    /** At once, because the visitor is somewhere else now. */
    cut() {
      state = "off";
      rpm = load = works = gear = 0;
    },

    step({ speed: signed, gas, boost, locked, slides }: Drives) {
      const speed = Math.abs(signed);
      const faster = (speed - last) / STEP;
      last = speed;
      pushes = mix(pushes, clamp(faster, -30, 30), ease(14, STEP));
      if (state === "off") return;
      since += STEP;
      if (state === "stops") {
        load = 0;
        rpm = Math.max(0, rpm - (TURNS.idle / STOPS) * STEP * (rpm > TURNS.idle ? 4 : 1));
        if (since > STOPS) this.cut();
        return;
      }

      const asks = gas ?? (pushes > 0.4 ? 1 : pushes < -1.2 ? 0 : 0.3);
      const hard = boost || slides > 0.3 ? 1 : clamp(0.28 + Math.max(0, pushes) / 9, 0, 1);
      const wanted = asks < 0.05 ? 0 : asks * hard;
      works = mix(works, wanted, ease(wanted > works ? 10 : asks < 0.05 ? 3.5 : 1.6, STEP));
      changes(speed);

      const isChanging = sinceChange < CHANGE;
      const heard = wanted === 0 ? 0 : isChanging ? 0.12 : Math.max(wanted, works);
      load = mix(load, heard, ease(heard > load ? 20 : 13, STEP));

      const wheels = locked ? 0 : inGear(speed);
      const loose = TURNS.idle + SLIPS * asks * Math.max(0.35, wanted);
      const spins = slides * SPINS * asks;
      const goal = clamp(Math.max(wheels, loose) + spins, TURNS.idle, TURNS.most + 150);
      if (state === "starts") {
        const { fires, runs } = START;
        if (since < fires) {
          rpm = mix(rpm, 230, ease(8, STEP));
          return;
        }
        const flares = goal + (FLARE - TURNS.idle) * clamp(1.6 - (since - fires) * 1.6, 0, 1);
        rpm = mix(rpm, flares, ease(11, STEP));
        if (since > runs) state = "runs";
        return;
      }
      rpm = mix(rpm, goal, ease(goal > rpm ? 13 : 10, STEP));
    },
  };
}
