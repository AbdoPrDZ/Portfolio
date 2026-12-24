import type { Roads, StopId } from "../../city/kit/roads.ts";
import type { Eyes } from "../camera/camera.ts";
import type { Offer } from "../interaction/offers.ts";
import { STEP } from "../loop.ts";
import type { Noises } from "../noises.ts";
import { createGear, type Stage } from "../player/gear.ts";
import { VISITOR, type Intent, type Player } from "../player/player.ts";
import {
  clamp,
  direction,
  groundDistance,
  inside,
  mix,
  mixAngle,
  mixVec,
  place,
  planHeading,
  soft,
  toWorld,
  vec,
  type Vec3,
} from "../space.ts";
import type { Solid, World } from "../world.ts";
import { createBlocks, type Flat } from "./blocks.ts";
import {
  BEFORE,
  createBoarding,
  moveDoor,
  onSeat,
  waysIn,
  waysOut,
  type Boarding,
  type Door,
  type Side,
} from "./boarding.ts";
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
  doors: { left: Door; right: Door };
};

/** What a trip is doing. `lost` is a car that found no way from where it is. */
export type TripState = "slows" | "goes" | "there" | "lost";
export type Trip = { stop: StopId; state: TripState; left: number };

/** A visitor sees that they can get in when they are so near to its side. */
const REACH = 1.5;
/** Seconds to slide onto the seat, and out again, where walls or other cars leave no room for a door. */
const SLIDES = 0.38;
/** Seconds in which the view moves from the seat to the middle of the car. */
const SETTLES = 0.5;
/** Somebody who already wants to drive or to walk away gets in and out faster. */
const HURRIES = 1.6;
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

/** The eyes of the driver, in the space of the car: behind its wheel, which is on the left. */
export const EYES = vec(0.44, 1.335, -0.15);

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
    const shut = (): Door => ({ before: 0, now: 0, goal: 0 });
    return { id, home, body, box, doors: { left: shut(), right: shut() } };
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
  let boards: { car: Own; way: Boarding; gets: "in" | "out" } | null = null;
  /** The side on which the visitor sits. Who came in at the right changes the seat behind the closed door. */
  let side: Side = 1;
  let settled = 1;
  let wantsOut = false;
  let trip: Trip | null = null;
  let track: Track | null = null;
  let [driven, hint] = [0, 0];
  /** Seconds that somebody has been in the way. */
  let waits = 0;
  /** Shift: nothing, the turbo, or the extra turbo. */
  const gear = createGear();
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

  /** The door of a side where somebody can stand before the seat, and whether there is more room beside it. */
  function doorOf({ body }: Own, wanted: Side): { side: Side; room: boolean } | null {
    const person = world.capsule(VISITOR.radius, VISITOR.height - 0.35);
    const isFree = (local: Vec3) => {
      const at = place(local, body.at, body.heading);
      const y = land?.height(at.x, at.z) ?? body.at.y;
      if (Math.abs(y - body.at.y) > 0.6 || (land && land.water(at.x, at.z) > 0.6)) return false;
      if (!blocks.isFree(at.x, at.z, VISITOR.radius + 0.05)) return false;
      return world.isFree(person, vec(at.x, y + 0.4 + (VISITOR.height - 0.35) / 2, at.z));
    };
    for (const one of [wanted, -wanted as Side]) {
      if (isFree(vec(BEFORE.x * one, 0, BEFORE.z)))
        return { side: one, room: isFree(vec(1.95 * one, 0, -0.72)) };
    }
    return null;
  }
  const doorAt = ({ doors }: Own, of: Side) => (of > 0 ? doors.left : doors.right);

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
    gear.reset();
    endTrip();
    world.enable(car.box, false);
    // What was moved is found only after a step.
    world.step();
    const { at, heading } = player.view();
    const { body } = car;
    const local = inside(at, body.at, body.heading);
    const door = doorOf(car, local.x < 0 ? -1 : 1);
    if (!door) {
      side = 1;
      slide = { from: { at, heading }, to: seatOf(car), part: 0, gets: "in" };
      noises.make("door-opens", car.body.at);
      return;
    }
    side = door.side;
    const legs = waysIn({ at: local, turn: heading - body.heading }, side, door.room);
    boards = { car, way: createBoarding(legs, doorAt(car, side)), gets: "in" };
  }

  function getOut() {
    if (!mine) return;
    stands(mine);
    // What was moved is found only after a step.
    world.step();
    const door = doorOf(mine, 1);
    if (door) {
      side = door.side;
      engine.stop();
      noises.make("stops", mine.body.at);
      const way = createBoarding(waysOut(side, door.room), doorAt(mine, side));
      boards = { car: mine, way, gets: "out" };
      mine = null;
      wantsOut = false;
      endTrip();
      return;
    }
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

  /** One step on the way in or out. The places are those of the car, which may stand on a slope. */
  function board({ car, way, gets }: NonNullable<typeof boards>, wants: boolean) {
    const { body } = car;
    const { at, turn, inside: carried, doing } = way.step(wants ? HURRIES : 1);
    const there = place(vec(at.x, 0, at.z), body.at, body.heading);
    const ground = land?.height(there.x, there.z) ?? body.at.y;
    player.sit(
      { at: { ...there, y: mix(ground, body.at.y + at.y, carried) }, heading: body.heading + turn },
      doing,
    );
    if (gets === "out") {
      if (!way.isOver && !(way.isOut && wants)) return;
      boards = null;
      player.stand();
    } else if (way.isOver) {
      boards = null;
      settled = 0;
      engine.start();
      noises.make("starts", body.at);
    }
  }

  /** The doors of all cars. One that somebody left open closes when they are out of its way. */
  function swing(car: Own) {
    for (const [door, of] of [
      [car.doors.left, 1],
      [car.doors.right, -1],
    ] as const) {
      if (door.goal && boards?.car !== car) {
        const hinge = place(vec(0.99 * of, 0, 0.85), car.body.at, car.body.heading);
        if (car === mine || groundDistance(hinge, player.view().at) > 1.85) door.goal = 0;
      }
      if (door.now === door.goal) continue;
      if (door.now === 0) noises.make("door-opens", car.body.at);
      moveDoor(door);
      if (door.now === 0) noises.make("door-shuts", car.body.at);
    }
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
      return mine !== null || slide !== null || boards !== null;
    },
    /** They get in or out right now. */
    get boards() {
      return boards !== null;
    },
    /** Where the figure of the driver sits, in the world, and whether an open door shows it. */
    driver(between: number): (Place & { isSeen: boolean }) | null {
      if (!mine) return null;
      const { at, heading } = mine.body.view(between);
      const { left, right } = mine.doors;
      return {
        at: place(onSeat(side), at, heading),
        heading,
        isSeen: Math.max(left.now, right.now) > 0.03,
      };
    },
    /** The eyes of the driver, who always sits behind the wheel, and how much the nose of the car looks up. */
    eyes(between: number): Eyes | null {
      if (!mine || boards) return null;
      const { at, heading, pitch, roll } = mine.body.view(between);
      const [x, y] = [
        EYES.x * Math.cos(roll) + EYES.y * Math.sin(roll),
        EYES.y * Math.cos(roll) - EYES.x * Math.sin(roll),
      ];
      const seat = vec(
        x,
        y * Math.cos(pitch) + EYES.z * Math.sin(pitch),
        EYES.z * Math.cos(pitch) - y * Math.sin(pitch),
      );
      return { at: place(seat, at, heading), heading, pitch };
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
      if (slide || boards) return [];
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
      boards = null;
      for (const { doors } of all)
        for (const door of [doors.left, doors.right]) door.goal = door.now = door.before = 0;
      wantsOut = false;
      engine.cut();
      endTrip();
    },

    begin() {
      for (const { body, doors } of all) {
        body.begin();
        doors.left.before = doors.left.now;
        doors.right.before = doors.right.now;
      }
    },

    /** One step. `people` are those who could be in the way. */
    step({ move, run, faster, brake, horn }: Intent, people: Thing[]) {
      for (const car of all) swing(car);
      if (boards) {
        board(boards, Math.hypot(move.x, move.y) > TOUCH);
        return engine.step(STILL);
      }
      if (slide) {
        slide.part = Math.min(1, slide.part + STEP / SLIDES);
        const part = slide.part * slide.part * (3 - 2 * slide.part);
        const { from, gets } = slide;
        const to = gets === "in" && mine ? seatOf(mine) : slide.to;
        player.sit(
          { at: mixVec(from.at, to.at, part), heading: mixAngle(from.heading, to.heading, part) },
          gets === "in" ? "drive" : null,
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
      const asks = { pressed: faster, runs: run, moves: move.y > 0 && !trip && !wantsOut };
      const pedals: Pedals = {
        gas: move.y,
        steer: move.x,
        brake: false,
        hand: brake,
        fast: gear.step(asks, 2) as Stage,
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
      settled = Math.min(1, settled + STEP / SETTLES);
      if (settled === 1 && mine.doors.right.now === 0) side = 1;
      const [seat, middle] = [onSeat(side), seatOf(mine)];
      const own = place(vec(seat.x, 0, seat.z), mine.body.at, mine.body.heading);
      player.sit({ ...middle, at: mixVec(own, middle.at, soft(settled)) }, "drive");
      const { speed, bump, boost, isLocked, marks, isPaved: onRoad } = car.body;
      engine.step({
        speed,
        // The way back is a gear like the others.
        gas: trip || wantsOut ? null : Math.abs(move.y),
        boost: boost > 0,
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
