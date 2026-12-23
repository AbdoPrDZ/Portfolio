import { scatter } from "../../city/kit/flat.ts";
import type { Blocks, Flat } from "../car/blocks.ts";
import type { Cars } from "../car/cars.ts";
import type { Thing } from "../car/way.ts";
import type { PlacedBuilding } from "../levels/level.ts";
import { add, direction, groundDistance, inside, place, type Vec3 } from "../space.ts";
import { CHAIR_REACH, type Chair } from "../player/rest.ts";
import type { Where } from "../where.ts";
import type { Land } from "../world.ts";
import type { Area, Seat, Stand } from "./area.ts";
import { createCitizen, startTalk, type Citizen, type Danger, type Taken } from "./citizen.ts";
import { roomsOf } from "./rooms.ts";
import { createWalks, type Streets } from "./walks.ts";

/** How many live in the streets near the visitor. */
const PEOPLE = 16;
/**
 * They are only near the visitor, in metres: they come where nobody looks from `hidden` on, or far away from `far` on,
 * where they fade in. They go when they are behind the visitor and further than `behind`, or further than `gone`.
 */
const NEAR = { least: 7, hidden: 20, far: 58, most: 80, behind: 48, gone: 98 };
/** Somebody who is so far from where they were a moment ago did not walk there. */
const JUMP = 30;
/** Seconds between two looks at who comes and who goes. */
const EVERY = 0.25;
/** From so far away the visitor could see somebody through the doors and windows. */
const HOUSE = 26;
/** People keep the way free that a car needs in the next seconds, and some metres more. */
const [CLEARS, SECONDS, PIECE] = [5, 1.6, 1.5];
/** A car that waits for somebody is for them like one that comes with so many metres per second. */
const WAITS = 3;
/** From one to the other, when they stand there from the beginning. */
const APART = 2.4;

export type Person = {
  citizen: Citizen;
  /** 1 in a building, where the lamps give light. */
  room: 0 | 1;
  /** From the space of its building to the world. */
  ground: { at: Vec3; heading: number } | null;
};
export type Crowd = ReturnType<typeof createCrowd>;

type House = {
  building: PlacedBuilding;
  area: Area;
  stands: Stand[];
  taken: Taken;
  people: Citizen[];
};

/** Everybody who lives in the city, apart from the robots that explain the buildings. */
export function createCrowd({
  streets,
  buildings,
  blocks,
  land,
  cars,
  isSeen,
}: {
  streets: Streets | null;
  buildings: readonly PlacedBuilding[];
  blocks: Blocks | null;
  land: Land | null;
  cars: Cars | null;
  /** Whether the visitor could see something at this place, near or far. */
  isSeen: (at: Vec3) => boolean;
}) {
  const random = scatter(1972);
  let parked: readonly Flat[] = [];
  const walks = streets && blocks && createWalks(streets, blocks, land, () => parked);
  const outside: Citizen[] = [];
  const taken: Taken = new Map();
  const houses = new Map<string, House>();
  let house: House | null = null;
  let last: Vec3 | null = null;
  let wait = 0;
  let ids = 0;
  let calm = false;

  function create(area: Area, seats: Taken, start: Stand | Seat) {
    const size = 0.93 + random() * 0.12;
    const id = ids++;
    return createCitizen({
      id,
      area,
      taken: seats,
      random,
      start,
      look: {
        // One after another, so those who are near each other look different.
        colours: id,
        size,
        pace: (1.05 + random() * 0.4) * size,
        style: random() < 0.6 ? "walk" : "stroll",
      },
    });
  }

  /** One who sits, two who talk, or one who walks, about at this place. */
  function come(area: Area, at: Vec3, isFree: (at: Vec3) => boolean): Citizen[] {
    const kind = random();
    if (kind < 0.3) {
      const seat = area.seats.find(
        (one) => !taken.has(one) && groundDistance(one.at, at) < 9 && isFree(one.at),
      );
      if (seat) {
        const one = create(area, taken, seat);
        const other = seat.beside;
        return other && !taken.has(other) && random() < 0.5
          ? [one, create(area, taken, other)]
          : [one];
      }
    }
    if (kind < 0.55) {
      for (let i = 0; i < 6; i++) {
        const angle = random() * Math.PI * 2;
        const there = add(at, direction(angle), 1.3);
        if (!area.mayStand(0, there)) continue;
        const pair = [
          create(area, taken, { level: 0, at, heading: angle }),
          create(area, taken, { level: 0, at: there, heading: angle + Math.PI }),
        ] as const;
        startTalk(pair[0], pair[1], 8 + random() * 30);
        return [...pair];
      }
    }
    const one = create(area, taken, { level: 0, at, heading: random() * Math.PI * 2 });
    if (random() < 0.8) one.hurry();
    return [one];
  }

  /** Those who are too far away go, and others come. `isFirst` is a new place: there they were always there. */
  function streetLife(visitor: Vec3, isFirst: boolean) {
    if (!walks) return;
    for (const one of outside) {
      const { at } = one.body;
      const far = groundDistance(at, visitor);
      const isHidden = far > NEAR.behind && !isSeen(at);
      if (isFirst || far > NEAR.gone || isHidden) {
        if (isFirst || isHidden) remove(outside, one);
        else one.leave();
      } else if (one.isGone) remove(outside, one);
    }
    for (let i = 0; i < (isFirst ? 280 : 5) && outside.length < PEOPLE; i++) {
      const far = NEAR.least + Math.sqrt(random()) * (NEAR.most - NEAR.least);
      const at = walks.around(visitor, random() * Math.PI * 2, far);
      if (!at) continue;
      const isFree = (spot: Vec3) => {
        const away = groundDistance(spot, visitor);
        if (away < NEAR.least) return false;
        if (isFirst) return true;
        return away > NEAR.far || (away > NEAR.hidden && !isSeen(spot));
      };
      if (!isFree(at) || outside.some((one) => groundDistance(one.body.at, at) < 5)) continue;
      const more = come(walks.area, at, isFree);
      if (isFirst || !isSeen(at)) for (const one of more) one.appear();
      outside.push(...more);
    }
  }

  function remove(from: Citizen[], one: Citizen) {
    one.dispose();
    from.splice(from.indexOf(one), 1);
  }

  /** The people of a building are there when the visitor comes near, and always the same ones. */
  function enter(building: PlacedBuilding): House {
    const { id } = building.layout.building;
    let known = houses.get(id);
    if (!known) {
      const { area, stands } = roomsOf(building.layout);
      known = { building, area, stands, taken: new Map(), people: [] };
      houses.set(id, known);
    }
    const { area, stands } = known;
    const seats = known.taken;
    const people: Citizen[] = [];
    building.layout.levels.forEach((_, level) => {
      const here = stands.filter((stand) => stand.level === level);
      const wanted = Math.min(level === 0 ? 3 : 2 + (here.length > 14 ? 1 : 0), here.length);
      const isFree = (at: Vec3) =>
        people.every((one) => one.body.level !== level || groundDistance(one.body.at, at) > APART);
      const sofas = area.seats.filter((seat) => seat.level === level);
      const sofa = sofas[Math.floor(random() * sofas.length)];
      const own: Citizen[] = [];
      if (sofa && random() < 0.75) own.push(create(area, seats, sofa));
      for (let i = 0; i < 24 && own.length < wanted; i++) {
        const stand = here[Math.floor(random() * here.length)]!;
        if (!isFree(stand.at)) continue;
        const one = create(area, seats, stand);
        own.push(one);
        people.push(one);
        // Two before one exhibit talk about it.
        if (own.length >= wanted || random() < 0.5) continue;
        const angle = random() * Math.PI * 2;
        const there = add(stand.at, direction(angle), 1.3);
        if (!area.mayStand(level, there)) continue;
        const other = create(area, seats, { level, at: there, heading: angle + Math.PI });
        startTalk(one, other, 10 + random() * 30);
        own.push(other);
        people.push(other);
      }
      people.push(...own.filter((one) => !people.includes(one)));
    });
    known.people = people;
    return known;
  }

  function nearHouse(visitor: Vec3, where: Where): PlacedBuilding | null {
    if (where) return where.building;
    let [found, least] = [null as PlacedBuilding | null, HOUSE];
    for (const building of buildings) {
      const { width, depth } = building.layout.building.size;
      const { x, z } = inside(visitor, building.ground.at, building.ground.heading);
      const far = Math.hypot(
        Math.max(0, Math.abs(x) - width / 2),
        Math.max(0, Math.abs(z) - depth / 2),
      );
      if (far < least) [found, least] = [building, far];
    }
    return found;
  }

  /** The car of the visitor while it wants to go on. Before one that stands nobody has to run. */
  function danger(): Danger | null {
    const body = cars?.mine?.body;
    if (!body) return null;
    const { rounds } = body;
    const speed = Math.abs(body.speed);
    const { at, heading, slip } = body.view();
    // One that drives by itself waits for people, and people make room for it.
    const known = cars.onward(CLEARS + Math.max(speed, WAITS) * SECONDS, PIECE);
    if (known) return { at, speed: Math.max(speed, WAITS), rounds, way: known };
    if (speed < 1.2) return null;
    // Nobody knows what a driver does next: straight on, where the car goes now.
    const goes = heading - slip + (body.speed < 0 ? Math.PI : 0);
    const way = [];
    for (let by = -3; by < CLEARS + speed * SECONDS; by += PIECE) {
      way.push({ at: add(at, direction(goes), by), heading: goes });
    }
    return { at, speed, rounds, way };
  }

  /** Those near enough to be seen on their floor, or from the next one. */
  const active = (level: number) =>
    house?.people.filter(({ body }) => Math.abs(body.level - level) <= 1) ?? [];
  let level = 0;

  return {
    /** The visitor asked their device for less movement: people stand and sit, and nobody walks around. */
    get calm() {
      return calm;
    },
    set calm(next: boolean) {
      calm = next;
    },
    walks,
    /** Everybody who can be seen. */
    get people(): Person[] {
      return [
        ...outside.map((citizen): Person => ({ citizen, room: 0, ground: null })),
        ...active(level).map((citizen): Person => ({
          citizen,
          room: 1,
          ground: house!.building.ground,
        })),
      ];
    },
    /** What a car has to stop for. */
    get inTheWay(): Thing[] {
      return outside.map(({ body: { at } }) => ({ x: at.x, z: at.z, radius: 0.35 }));
    },
    /** Those who walk in a building, in the world: doors open for them. */
    get walking(): Vec3[] {
      return active(level)
        .filter(({ body }) => body.walking)
        .map(({ body }) =>
          place(body.at, house!.building.ground.at, house!.building.ground.heading),
        );
    },

    /** The nearest seat before which the visitor stands, if nobody has it. */
    chair(visitor: Vec3): Chair | null {
      const known = [
        house && { ...house, ground: house.building.ground },
        walks && { area: walks.area, taken, ground: { at: { x: 0, y: 0, z: 0 }, heading: 0 } },
      ];
      let [found, least]: [Chair | null, number] = [null, CHAIR_REACH];
      for (const { area, taken, ground } of known.filter((one) => one !== null)) {
        const own = inside(visitor, ground.at, ground.heading);
        for (const seat of area.seats) {
          const far = groundDistance(seat.front, own);
          if (far >= least || Math.abs(seat.front.y - own.y) > 0.8 || taken.has(seat)) continue;
          least = far;
          found = {
            at: place(seat.at, ground.at, ground.heading),
            front: place(seat.front, ground.at, ground.heading),
            heading: seat.heading + ground.heading,
            take: () => taken.set(seat, null),
            leave: () => {
              if (taken.get(seat) === null) taken.delete(seat);
            },
          };
        }
      }
      return found;
    },

    begin() {
      for (const one of outside) one.begin();
      for (const one of active(level)) one.begin();
    },
    /** One step. `guides` are the robots of the buildings, in the world. */
    step(visitor: { at: Vec3; where: Where }, guides: readonly { id: string; at: Vec3 }[]) {
      const now = danger();
      parked = (cars?.all ?? [])
        .filter((car) => !(now && car === cars!.mine))
        .flatMap(({ body }) => body.rounds);
      const { at, where } = visitor;
      const isFirst = !last || groundDistance(last, at) > JUMP;
      last = at;
      wait -= 1 / 60;
      if (isFirst || wait < 0) {
        wait = EVERY;
        streetLife(at, isFirst);
        const near = nearHouse(at, where);
        if (near !== (house?.building ?? null)) {
          for (const one of house?.people ?? []) one.dispose();
          house = near && enter(near);
          if (isFirst || where) for (const one of house?.people ?? []) one.appear();
        }
      }
      level = where?.level ?? 0;
      walks?.prepare();

      for (const one of outside) {
        one.step({ visitor: { at }, guides: NOBODY, people: outside, danger: now, calm });
      }
      const inHere = active(level);
      if (!house || !inHere.length) return;
      const { ground, layout } = house.building;
      const own = inside(at, ground.at, ground.heading);
      const robots = guides
        .filter(({ id }) => id === layout.building.id)
        .map((robot) => inside(robot.at, ground.at, ground.heading));
      const around = { visitor: { at: own }, guides: robots, people: inHere, danger: null, calm };
      for (const one of inHere) one.step(around);
    },
  };
}

const NOBODY: readonly Vec3[] = [];
