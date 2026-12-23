import type { Roads, StopId } from "../../city/kit/roads.ts";
import type { Offer } from "../interaction/offers.ts";
import { STEP } from "../loop.ts";
import type { Noises } from "../noises.ts";
import { VISITOR, type Intent, type Player } from "../player/player.ts";
import {
  clamp,
  direction,
  groundDistance,
  mixAngle,
  mixVec,
  place,
  planHeading,
  toWorld,
  vec,
  type Vec3,
} from "../space.ts";
import type { Solid, World } from "../world.ts";
import { createBlocks, type Flat } from "./blocks.ts";
import {
  CAR,
  carries,
  createCarBody,
  fits,
  NO_PEDALS,
  ROUND,
  ROUNDS,
  type CarBody,
  type Pedals,
  type Place,
} from "./body.ts";
import { createEngine, type Drives } from "./engine.ts";
import { createRoadMap, findWay, NEEDS, poseAt, type Fits, type Thing, type Track } from "./way.ts";

/** What the city knows about its cars. */
export type Traffic = {
  roads: Roads;
  /** What stands in the streets. A building is one block. */
  solids: Solid[];
};

export type Car = {
  id: string;
  body: CarBody;
  /** Where it waits for somebody. */
  home: Place;
};

/** What a trip is doing. `lost` is a car that found no way from where it is. */
export type TripState = "slows" | "goes" | "there" | "lost";
export type Trip = { stop: StopId; state: TripState; left: number };

/** A visitor sees that they can get in when they are so near to its side. */
const REACH = 1.5;
/** Seconds to slide onto the seat, and out again. */
const SLIDES = 0.38;
/** A car that stands somewhere else goes home when nobody sees it and the visitor is so far away. */
const ALONE = { last: 95, other: 40 };
/** The pedals and the wheel count from here on. A touch that is lighter does not end a trip. */
const TOUCH = 0.35;
/** Metres per second for each second, when somebody is in the way. */
const CAREFUL = 7.5;
const SMOOTH = 6.5;
/** So far it looks, in metres: from its highest speed it can stop there. */
const AHEAD = 46;
/** What the car leaves free before somebody. */
const POLITE = 1.1;

/** What an engine hears from a car that nobody drives. */
const STILL: Drives = { speed: 0, gas: 0, boost: false, locked: false, slides: 0 };

export type Cars = ReturnType<typeof createCars>;

export function createCars(
  world: World,
  player: Player,
  { roads, solids }: Traffic,
  {
    words,
    isSeen,
    noises,
  }: {
    words: { enter: string; leave: string };
    isSeen: (at: Vec3) => boolean;
    noises: Noises;
  },
) {
  const { land } = world;
  const blocks = createBlocks(solids, land);
  const isPaved = ({ x, z }: Flat) => roads.isPaved([x, -z]);
  const map = createRoadMap(roads, (at) => {
    if (!carries(land, at) || !blocks.isFree(at.x, at.z, NEEDS.least)) return 0;
    return blocks.isFree(at.x, at.z, NEEDS.well) ? 2 : 1;
  });

  const all = roads.parking.map(({ id, at, toward }) => {
    const home: Place = { at: toWorld(at), heading: planHeading(toward) };
    const body = createCarBody(home, { blocks, land, isPaved });
    const box = world.addMoving({
      kind: "barrier",
      at: vec(),
      size: vec(CAR.side * 2, CAR.height + 0.3, CAR.front - CAR.rear),
    });
    return { id, home, body, box };
  });
  type Own = (typeof all)[number];

  /** People on foot walk around a car where it stands. */
  function stands({ body, box }: Own) {
    const { at, heading } = body;
    const middle = place(vec(0, CAR.height / 2, (CAR.front + CAR.rear) / 2), at, heading);
    world.enable(box, true);
    world.move(box, middle, heading);
  }
  for (const car of all) stands(car);

  let mine: Own | null = null;
  /** The last one that the visitor used. It waits for them near the place where they left it. */
  let last: Own | null = null;
  let slide: { from: Place; to: Place; part: number; gets: "in" | "out" } | null = null;
  let wantsOut = false;
  let trip: Trip | null = null;
  let track: Track | null = null;
  let [driven, hint] = [0, 0];
  /** Seconds that somebody has been in the way. */
  let waits = 0;
  /** Only the car of the visitor runs. */
  const engine = createEngine();
  let sinceKnock = 1;
  let horns = false;

  const others = (car: Own) => all.filter((one) => one !== car).flatMap(({ body }) => body.rounds);
  const fitsHere: Fits = (pose, room) => fits(blocks, land, pose, room);

  const seatOf = ({ body }: Own): Place => ({
    at: place(CAR.seat, body.at, body.heading),
    heading: body.heading,
  });

  /** Somewhere beside the car where a person can stand. The left side first: there the visitor looks for the door. */
  function placeBeside({ body }: Own): Vec3 | null {
    const { height, radius } = VISITOR;
    const person = world.capsule(radius, height - 0.35);
    const isFree = (at: Vec3) => {
      if (land && (land.water(at.x, at.z) > 0.9 || land.normal(at.x, at.z).y < 0.75)) return false;
      if (Math.abs(at.y - body.at.y) > 1.6) return false;
      if (!blocks.isFree(at.x, at.z, radius + 0.08)) return false;
      return world.isFree(person, vec(at.x, at.y + 0.38 + (height - 0.35) / 2, at.z));
    };
    for (let away = 0.55; away < 9; away += 0.7) {
      const side = CAR.side + away;
      const spots = [
        [side, 0.3],
        [-side, 0.3],
        [side, -1.6],
        [-side, -1.6],
        [side, 2],
        [-side, 2],
        [0, CAR.rear - away],
        [0, CAR.front + away],
      ] as const;
      for (const [x, z] of spots) {
        const at = place(vec(x, 0, z), body.at, body.heading);
        const there = { ...at, y: land?.height(at.x, at.z) ?? body.at.y };
        if (isFree(there)) return there;
      }
    }
    return null;
  }

  const isHome = ({ body, home }: Own) => groundDistance(body.at, home.at) < 0.5;
  /** Without a driver on the way: somebody would see it appear or disappear, so it waits until nobody looks. */
  function goHome(car: Own) {
    const { at } = player.view();
    const far = car === last ? ALONE.last : ALONE.other;
    for (const spot of [car.body.at, car.home.at])
      if (groundDistance(at, spot) < far || isSeen(spot)) return;
    car.body.put(car.home);
    stands(car);
  }

  function endTrip() {
    trip = null;
    track = null;
  }

  function getIn(car: Own) {
    if (mine) return;
    mine = car;
    last = car;
    wantsOut = false;
    endTrip();
    world.enable(car.box, false);
    const { at, heading } = player.view();
    slide = { from: { at, heading }, to: seatOf(car), part: 0, gets: "in" };
    noises.make("door-opens", car.body.at);
  }

  function getOut() {
    if (!mine) return;
    stands(mine);
    // What was moved is found only after a step.
    world.step();
    const at = placeBeside(mine);
    if (!at) {
      // Nowhere to stand. The car stays with the visitor, and they can drive on.
      world.enable(mine.box, false);
      wantsOut = false;
      return;
    }
    const seat = seatOf(mine);
    slide = { from: seat, to: { at, heading: seat.heading }, part: 0, gets: "out" };
    engine.stop();
    noises.make("stops", seat.at);
    noises.make("door-opens", seat.at);
    mine = null;
    wantsOut = false;
    endTrip();
  }

  /** Metres that are free before the car on its way: people, and cars that somebody left there. */
  function freeAhead(car: Own, people: Thing[]): number {
    // People can take a step. A car that stands there does not, and the way leads just around it.
    const things: Thing[] = [
      ...people.map((one) => ({ ...one, radius: one.radius + 0.25 })),
      ...others(car).map((one) => ({ ...one, radius: ROUND + 0.01 })),
    ];
    const near = things.filter(
      (thing) => groundDistance(vec(thing.x, 0, thing.z), car.body.at) < AHEAD + 5,
    );
    if (!near.length || !track) return Infinity;
    const isBack = poseAt(track, driven + 0.1, hint).back;
    for (let ahead = 0; ahead < AHEAD; ahead += 0.7) {
      const there = poseAt(track, driven + ahead, hint);
      if (there.back !== isBack) break;
      const { x, z } = direction(there.heading);
      const nose = ROUNDS[isBack ? 0 : 3];
      const [nx, nz] = [there.at.x + x * nose, there.at.z + z * nose];
      if (near.some((one) => Math.hypot(one.x - nx, one.z - nz) < ROUND + one.radius)) return ahead;
      if (driven + ahead > track.length) break;
    }
    return Infinity;
  }

  function plan(car: Own, now: Trip) {
    const apart = others(car);
    const isStill: Fits = ({ at, heading }, room) => {
      const { x, z } = direction(heading);
      return ROUNDS.every((by) =>
        apart.every(
          (one) => Math.hypot(at.x + x * by - one.x, at.z + z * by - one.z) > ROUND * 2 + room,
        ),
      );
    };
    track = findWay(
      map,
      { at: car.body.at, heading: car.body.heading },
      now.stop,
      fitsHere,
      isStill,
    );
    [driven, hint, waits] = [0, 0, 0];
    trip = track
      ? { ...now, state: "goes", left: track.length }
      : { ...now, state: "lost", left: 0 };
  }

  function follow(car: Own, now: Trip, people: Thing[]) {
    if (!track) return;
    const { body } = car;
    const here = poseAt(track, driven, hint);
    const next = poseAt(track, driven + 0.35, here.i);
    const free = freeAhead(car, people);
    const careful = Math.sqrt(2 * CAREFUL * Math.max(0, free - POLITE));
    const wanted = Math.min(Math.max(here.speed, Math.min(next.speed, 0.35)), careful);
    const was = Math.abs(body.speed);
    const pace =
      wanted > was ? Math.min(wanted, was + SMOOTH * STEP) : Math.max(wanted, was - 9 * STEP);
    driven = Math.min(track.length, driven + pace * STEP);
    const to = poseAt(track, driven, here.i);
    hint = to.i;
    waits = pace < 0.05 && driven < track.length ? waits + STEP : 0;
    body.glide({
      at: to.at,
      heading: to.heading,
      speed: to.back ? -pace : pace,
      steer: to.steer,
      brakes: pace < was - 0.01 || pace < 0.05,
    });
    const left = track.length - driven;
    if (left < 0.06) {
      trip = { ...now, state: "there", left: 0 };
      track = null;
    } else {
      trip = { ...now, left };
      // Somebody left a car there after this one began: another way around it.
      if (waits > 2.5) plan(car, now);
    }
  }

  return {
    all: all as Car[],
    /** Everything that stands in the streets, for others who move there. */
    blocks,
    stops: roads.stops.map(({ id }) => id),
    /** The car that the visitor sits in. */
    get mine(): Car | null {
      return mine;
    },
    /** The visitor sits in a car, or gets in or out: they do not walk. */
    get holds() {
      return mine !== null || slide !== null;
    },
    get trip() {
      return trip;
    },
    /** The engine of that car. */
    engine,
    get horn() {
      return mine !== null && horns;
    },
    /** The next metres of its way while it drives by itself, also while it waits for somebody. */
    onward(far: number, every: number): Place[] | null {
      if (!mine || !track) return null;
      const places: Place[] = [];
      for (let by = -every; by < far && driven + by < track.length; by += every) {
        const { at, heading, back } = poseAt(track, Math.max(0, driven + by), hint);
        places.push({ at: vec(at.x, 0, at.z), heading: heading + (back ? Math.PI : 0) });
      }
      return places;
    },
    /** Round things that people walk around. The own car of the visitor is one of them only while it moves. */
    get moving(): { car: Car; speed: number } | null {
      return mine ? { car: mine, speed: mine.body.speed } : null;
    },

    offers(): Offer[] {
      if (slide) return [];
      const { at } = player.view();
      if (mine)
        return [
          { id: "car.leave", label: words.leave, at, reach: 1, act: () => (wantsOut = true) },
        ];
      return all.flatMap((car): Offer[] => {
        const { body } = car;
        const { x, z } = direction(body.heading);
        const [dx, dz] = [at.x - body.at.x, at.z - body.at.z];
        const by = clamp(dx * x + dz * z, CAR.rear + 0.8, CAR.front - 0.8);
        const spot = { x: body.at.x + x * by, y: body.at.y, z: body.at.z + z * by };
        const inTheWater = (land?.water(at.x, at.z) ?? 0) > 0.6;
        if (inTheWater) return [];
        return [
          {
            id: `car.${car.id}`,
            label: words.enter,
            at: spot,
            reach: CAR.side + REACH,
            act: () => getIn(car),
          },
        ];
      });
    },

    /** Drives by itself to a place. It first slows down where it is. */
    go(stop: StopId) {
      if (!mine) return;
      wantsOut = false;
      track = null;
      trip = { stop, state: "slows", left: 0 };
    },
    /** The visitor drives again. */
    stop: endTrip,
    leave() {
      wantsOut = mine !== null;
    },
    /** The visitor is somewhere else at once. Their car stays where it is. */
    drop() {
      if (mine) stands(mine);
      mine = null;
      slide = null;
      wantsOut = false;
      engine.cut();
      endTrip();
    },

    begin() {
      for (const { body } of all) body.begin();
    },

    /** One step. `people` are those who could be in the way. */
    step({ move, run, brake, horn }: Intent, people: Thing[]) {
      if (slide) {
        slide.part = Math.min(1, slide.part + STEP / SLIDES);
        const part = slide.part * slide.part * (3 - 2 * slide.part);
        const { from, gets } = slide;
        const to = gets === "in" && mine ? seatOf(mine) : slide.to;
        player.sit(
          { at: mixVec(from.at, to.at, part), heading: mixAngle(from.heading, to.heading, part) },
          gets === "in",
        );
        if (slide.part < 1) return engine.step(STILL);
        slide = null;
        noises.make("door-shuts", from.at);
        if (gets === "out") player.stand();
        else if (mine) {
          engine.start();
          noises.make("starts", mine.body.at);
        }
      }
      for (const car of all) {
        if (car !== mine && !isHome(car)) goHome(car);
      }
      if (!mine) return engine.step(STILL);

      const car = mine;
      const touched = Math.abs(move.x) > TOUCH || Math.abs(move.y) > TOUCH || brake;
      if (trip && trip.state !== "slows" && touched) endTrip();
      const pedals: Pedals = {
        gas: move.y,
        steer: move.x,
        brake: false,
        hand: brake,
        fast: run,
      };
      if (wantsOut) {
        endTrip();
        if (Math.abs(car.body.speed) < 0.4) getOut();
        else car.body.drive({ ...NO_PEDALS, brake: true }, others(car));
      } else if (trip?.state === "slows") {
        if (Math.abs(car.body.speed) < 0.4) plan(car, trip);
        else car.body.drive({ ...NO_PEDALS, brake: true }, others(car));
      } else if (trip && track) follow(car, trip, people);
      else if (trip) car.body.drive({ ...NO_PEDALS, brake: true }, others(car));
      else car.body.drive(pedals, others(car));
      if (!mine) return;
      player.sit(seatOf(mine), true);
      const { speed, bump, boost, isLocked, marks, isPaved: onRoad } = car.body;
      engine.step({
        speed,
        // The way back is a gear like the others.
        gas: trip || wantsOut ? null : Math.abs(move.y),
        boost: boost.on,
        locked: isLocked,
        slides: onRoad ? marks.rear : 0,
      });
      horns = horn;
      sinceKnock += STEP;
      if (bump > 1 && sinceKnock > 0.25) {
        noises.make("knock", car.body.at, clamp(bump / 14, 0.08, 1));
        sinceKnock = 0;
      }
    },
  };
}
