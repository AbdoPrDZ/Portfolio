import type { Offer } from "../interaction/offers.ts";
import { STEP } from "../loop.ts";
import type { Noises } from "../noises.ts";
import { createGear, type Stage } from "../player/gear.ts";
import type { Player } from "../player/player.ts";
import { clamp, groundDistance, headingTo, soft, turnBetween, type Vec3 } from "../space.ts";
import type { Land, Solid } from "../world.ts";
import { createAir, type Round } from "./air.ts";
import { createFlight, DRONE, HOVERS, type Flight, type Wish } from "./flight.ts";
import { createWay, type Way } from "./way.ts";

/** What the city knows about the air over its streets. */
export type AirTraffic = {
  /** Closed ways on which drones fly by themselves. */
  ways: { id: string; points: Vec3[]; speed: number; turbo?: number; hasCargo: boolean }[];
  /** Where a drone waits for somebody. `stand` holds the goggles and the remote. */
  pads: { id: string; at: Vec3; heading: number; stand: Vec3 }[];
  /** What nobody flies through: boxes, and the crowns of the trees. */
  solids: Solid[];
  rounds: Round[];
};

/** One that works in the city, always on the same way. */
export type CityDrone = {
  id: string;
  way: Way;
  hasCargo: boolean;
  speed: number;
  turbo?: number;
  /** Metres on its way, and seconds of its time, at which it began. */
  starts: number;
  early: number;
};
export type OwnDrone = {
  id: string;
  flight: Flight;
  /** The middle of the drone when it waits. */
  home: { at: Vec3; heading: number };
  stand: Vec3;
  /** On the way back to its pad, by itself. */
  goes: Return | null;
};
type Return = { from: Vec3; over: number; part: 0 | 1 | 2; since: number };
type Shift = { runs: boolean; faster: boolean };

/** What the visitor does: puts the goggles on, or sees through them. */
export type FlyState = "gears" | "flies";

/**
 * Seconds until they see what the drone sees, and seconds of that until the goggles are over their eyes. Taking them
 * off is quick: nobody waits for it.
 */
export const GEARS = { all: 2.1, puts: 0.75, dark: 0.22, off: 0.16 };
/** From so far away somebody can take the goggles from the stand. */
const REACH = 1.9;
/** Those of the city that have a turbo use it for some seconds, again and again. */
const TURBO = { lasts: 6, every: 23 };

/** How far one of the city has come after some seconds, how fast it is, and how much of that is its turbo. */
export function paceOf({ speed, turbo }: Pick<CityDrone, "speed" | "turbo">, seconds: number) {
  if (!turbo) return { metres: seconds * speed, speed, rush: 0 };
  const { lasts, every } = TURBO;
  const more = turbo - speed;
  const rounds = Math.floor(seconds / every);
  const now = Math.min(seconds - rounds * every, lasts);
  // It gets faster and slower again as softly as a wave.
  const gone = now / 2 - (lasts / (4 * Math.PI)) * Math.sin((2 * Math.PI * now) / lasts);
  const rush = Math.sin((Math.PI * now) / lasts) ** 2;
  return {
    metres: seconds * speed + (rounds * (lasts / 2) + gone) * more,
    speed: speed + more * rush,
    rush,
  };
}

/** When it starts it rises so far by itself. */
const RISES = 1.75;
/** Metres over the plaza at which a drone goes home, above every roof, and its speeds there. */
const HOME = { high: 48, up: 13, across: 24, down: 9 };

export type Drones = ReturnType<typeof createDrones>;

export function createDrones(
  player: Player,
  { ways, pads, solids, rounds }: AirTraffic,
  {
    land,
    words,
    noises,
  }: { land: Land | null; words: { fly: string; land: string }; noises: Noises },
) {
  const air = createAir(solids, rounds, land);
  const city: CityDrone[] = ways.map(({ points, ...one }, i) => {
    const way = createWay(points);
    // Nobody sees them all at the beginning of their ways.
    const part = (i * 0.618) % 1;
    return { ...one, way, starts: part * way.length, early: part * TURBO.every };
  });
  const own: OwnDrone[] = pads.map(({ id, at, heading, stand }) => {
    const home = { at: { ...at, y: at.y + DRONE.stands }, heading };
    return { id, home, stand, flight: createFlight(home, air), goes: null };
  });

  let mine: OwnDrone | null = null;
  /** Shift: as usual, fast, or with the turbo. */
  const gear = createGear();
  let state: FlyState = "gears";
  let since = 0;
  /** Where the visitor stands while they fly. */
  let feet = { at: { x: 0, y: 0, z: 0 }, heading: 0 };
  let turned = 0;
  /** Where the drone was when they took the remote. */
  let begins = { at: { x: 0, y: 0, z: 0 }, high: 0 };
  let sinceKnock = 1;
  /** Seconds since they want to take the goggles off. */
  let ends: number | null = null;
  let calm = false;
  /** Seconds since the city began, without those in which its drones hang still. */
  let [time, was] = [0, 0];

  const isHome = ({ flight, home }: OwnDrone) =>
    groundDistance(flight.at, home.at) < 0.02 && Math.abs(flight.at.y - home.at.y) < 0.02;

  function start(drone: OwnDrone) {
    if (mine) return;
    mine = drone;
    state = "gears";
    since = 0;
    ends = null;
    drone.goes = null;
    drone.flight.stop();
    const { at, heading } = player.view();
    feet = { at, heading: headingTo(at, drone.home.at) };
    turned = heading;
    const from = drone.flight.at;
    begins = { at: { ...from }, high: isHome(drone) ? RISES : 0 };
  }

  /** The visitor is back where they stand, at once. The drone finds its way home by itself. */
  function stop() {
    if (!mine) return;
    const drone = mine;
    mine = null;
    drone.flight.stop();
    if (!isHome(drone))
      drone.goes = {
        from: { ...drone.flight.at },
        over: Math.max(HOME.high, drone.flight.at.y),
        part: 0,
        since: 0,
      };
  }

  /** Up over all roofs, across the city, and down to its pad. Nothing is in the way of that. */
  function goHome(drone: OwnDrone, way: Return) {
    const { flight, home } = drone;
    flight.power(1);
    const { x, y, z } = flight.at;
    if (way.part === 0 && groundDistance(flight.at, home.at) < 0.4) way.part = 2;
    if (way.part === 0) {
      way.since += STEP;
      const pace = HOME.up * soft(way.since / 0.8) * clamp((way.over - y) / 5, 0.12, 1);
      const next = Math.min(way.over, y + pace * STEP);
      flight.glide({ x, y: next, z }, headingTo(flight.at, home.at));
      if (next >= way.over - 0.05) Object.assign(way, { part: 1, since: 0 });
    } else if (way.part === 1) {
      way.since += STEP;
      const left = groundDistance(flight.at, home.at);
      const pace = HOME.across * soft(way.since / 1.2) * clamp(left / 16, 0.06, 1);
      const by = Math.min(1, (pace * STEP) / Math.max(left, 1e-6));
      flight.glide(
        { x: x + (home.at.x - x) * by, y, z: z + (home.at.z - z) * by },
        left > 3 ? headingTo(flight.at, home.at) : home.heading,
      );
      if (left < 0.05) Object.assign(way, { part: 2, since: 0 });
    } else {
      const left = y - home.at.y;
      const pace = HOME.down * clamp(left / 6, 0.05, 1);
      const by = clamp(left / 3, 0, 1);
      flight.glide(
        {
          x: home.at.x + (x - home.at.x) * by,
          y: Math.max(home.at.y, y - pace * STEP),
          z: home.at.z + (z - home.at.z) * by,
        },
        home.heading,
      );
      if (left < 0.012) {
        flight.rest();
        drone.goes = null;
      }
    }
  }

  return {
    air,
    /** Those that work in the city. */
    city,
    /** Those that wait on a pad. */
    own,
    /** The one that the visitor flies. */
    get mine() {
      return mine;
    },
    /** The visitor has the remote in their hand: they do not walk. */
    get holds() {
      return mine !== null;
    },
    get state(): FlyState | null {
      return mine && state;
    },
    /** They see what the drone sees, or the drone from behind. */
    get flies() {
      return mine !== null && state === "flies";
    },
    /** Seconds since they took the goggles, for as long as they wear them. */
    get dressing() {
      return mine && (state === "flies" ? GEARS.all + since : since);
    },
    /** For a moment nothing is seen: when the goggles go on, and when they come off. */
    get isDark() {
      return (
        mine !== null && (ends !== null || (state === "gears" && since > GEARS.all - GEARS.dark))
      );
    },
    /** A setting of the visitor: the drones of the city then hang in the air. */
    set calm(yes: boolean) {
      calm = yes;
    },
    get calm() {
      return calm;
    },

    /** Where one of the city is on its way, and how it stands in the air there. */
    pose(drone: CityDrone, between = 1) {
      const seconds = drone.early + was + (time - was) * between;
      const { metres, speed, rush } = paceOf(drone, seconds);
      const at = drone.starts + metres;
      return { ...drone.way.pose(at, calm ? 0 : speed), metres: at, speed, rush };
    },

    offers(): Offer[] {
      const { at } = player.view();
      if (mine)
        return [{ id: "drone.land", label: words.land, at, reach: 1, act: () => (ends ??= 0) }];
      if ((land?.water(at.x, at.z) ?? 0) > 0.4 || !player.grounded) return [];
      return own.map((drone) => ({
        id: `drone.${drone.id}`,
        label: words.fly,
        at: drone.stand,
        reach: REACH + 1,
        act: () => start(drone),
      }));
    },
    /** The visitor is somewhere else at once. */
    drop() {
      const drone = mine;
      stop();
      if (!drone) return;
      drone.goes = null;
      drone.flight.rest();
    },

    begin() {
      was = time;
      for (const { flight } of own) flight.begin();
    },
    /** One step. `heading` is where the camera looks. Shift is held while it `runs`, and `faster` is a press of it. */
    step({ move, rise, heading, runs, faster }: Omit<Wish, "gear"> & Shift) {
      if (!calm) time += STEP;
      for (const drone of own) if (drone.goes) goHome(drone, drone.goes);
      if (!mine) return;
      if (ends !== null && (ends += STEP) > GEARS.off) {
        ends = null;
        stop();
        player.stand();
        return;
      }
      const { flight } = mine;
      since += STEP;
      if (state === "gears") {
        turned += clamp(turnBetween(turned, feet.heading), -6 * STEP, 6 * STEP);
        player.sit({ at: feet.at, heading: turned }, "fly");
        flight.power(1, 2.2);
        // It waits for the goggles, and then it rises beside its pilot.
        const rise = soft((since - GEARS.puts * 0.9) / (GEARS.all - GEARS.puts * 0.9));
        const { at } = begins;
        flight.glide({ ...at, y: at.y + begins.high * rise }, flight.view().heading);
        if (since >= GEARS.all) {
          state = "flies";
          since = 0;
          flight.stop();
          gear.reset();
        }
        return;
      }
      player.sit(feet, "fly");
      flight.power(1);
      // In the first moment the camera still finds its place.
      const moves = rise !== 0 || Math.hypot(move.x, move.y) >= 0.05;
      const asks = gear.step({ pressed: faster, runs, moves }, 2) as Stage;
      flight.fly(
        since < 0.15
          ? { ...HOVERS, heading: flight.view().heading }
          : { move, rise, heading, gear: asks },
      );
      sinceKnock += STEP;
      if (flight.bump > 1.2 && sinceKnock > 0.3) {
        noises.make("knock", flight.at, clamp(flight.bump / 30, 0.05, 0.5));
        sinceKnock = 0;
      }
    },

    /** The middle of the picture while somebody flies. */
    view(between: number) {
      return mine && state === "flies" ? mine.flight.view(between) : null;
    },
  };
}
