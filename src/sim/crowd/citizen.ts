import { ROUND } from "../car/body.ts";
import { STEP } from "../loop.ts";
import type { Way } from "../nav/way.ts";
import { wayAlong } from "../nav/way.ts";
import { createBody, type Body } from "../robot/body.ts";
import {
  add,
  clamp,
  direction,
  groundDistance,
  headingTo,
  mix,
  mixVec,
  turnBetween,
  type Vec3,
} from "../space.ts";
import type { Area, Seat, Stand } from "./area.ts";

/** What an inhabitant does with its body. */
export type Doing = "stand" | "walk" | "run" | "sitDown" | "sit" | "getUp";
/** Seconds of the movements that end. */
export const LASTS = { sitDown: 1.3, getUp: 1.03 };
/** Seconds to come into the picture, and to leave it. */
const FADES = 0.9;
/** How near two of them stand when they talk. */
const TALKS = 1.3;
/** Nearer than this somebody who stands goes out of the way of the visitor. */
const TOO_NEAR = 0.8;
/** So far they see the visitor, and look at them. */
const NOTICES = 4.6;
/** How far a head turns to a side. */
const NECK = 1.05;
/** Nearer than this to the middle of a round part of a car nobody stays. */
const PUSHED = ROUND + 0.3;
/** From the middle of the way of a car to where nobody is in it. */
const WIDE = 2;
/** Metres per second out of the way of a car. */
const FLEES = 5;

type Talk = { people: [Citizen, Citizen]; speaks: 0 | 1; turn: number; left: number };
type Plan =
  | { to: "stand"; heading: number | null; lasts: number }
  | { to: "sit"; seat: Seat }
  | { to: "talk"; with: Citizen };

/** A car on its way, seen from above. */
export type Danger = {
  at: Vec3;
  speed: number;
  rounds: readonly { x: number; z: number }[];
  /** Where it will be next, in small pieces. */
  way: readonly { at: Vec3; heading: number }[];
};

/** What an inhabitant can know in one step, in the space of its area. */
export type Around = {
  visitor: { at: Vec3 } | null;
  /** The robots of the building, who also have to pass. */
  guides: readonly Vec3[];
  people: readonly Citizen[];
  danger: Danger | null;
  /** The visitor asked for less movement: nobody walks around. */
  calm: boolean;
};

export type Citizen = {
  readonly id: number;
  readonly look: Look;
  readonly body: Body;
  readonly doing: Doing;
  readonly seat: Seat | null;
  readonly talk: Talk | null;
  /** It speaks at this moment, and the other one listens. */
  readonly speaks: boolean;
  /** Stands somewhere with nobody, and has time. */
  readonly isAlone: boolean;
  readonly isLeaving: boolean;
  /** Nobody can see it any more. */
  readonly isGone: boolean;
  /** Somebody comes to talk with it, so it stays for these seconds. */
  expect: (other: Citizen | null, seconds: number) => void;
  isWaitingFor: (other: Citizen) => boolean;
  join: (talk: Talk) => void;
  hush: () => void;
  /** It goes out of the picture, and then it is gone. */
  leave: () => void;
  /** It is there at once, because nobody was looking. */
  appear: () => void;
  /** It has to do something else now. */
  hurry: () => void;
  /** Everybody can sit there again, and nobody waits any more. */
  dispose: () => void;
  begin: () => void;
  step: (around: Around) => void;
  view: (at?: number) => {
    at: Vec3;
    heading: number;
    /** How far its head is turned to the left. */
    head: number;
    /** From 0, not there, to 1. */
    seen: number;
    speed: number;
    /** Seconds since its movement began. */
    since: number;
  };
};
export type Look = { colours: number; size: number; pace: number; style: "walk" | "stroll" };

const between = (random: () => number, from: number, to: number) => mix(from, to, random());

/** Somebody who lives in the city. They are not solid, they never ask for anything, and they give way. */
export function createCitizen({
  id,
  area,
  taken,
  random,
  start,
  look,
}: {
  id: number;
  area: Area;
  /** Seats that somebody has, or is on the way to. */
  taken: Map<Seat, Citizen>;
  random: () => number;
  start: Stand | Seat;
  look: Look;
}): Citizen {
  const isSeat = "gate" in start;
  const body = createBody(area.paths, { ...start, ...(isSeat && { at: start.front }) });
  let doing: Doing = isSeat ? "sit" : "stand";
  let seat: Seat | null = isSeat ? start : null;
  /** Seconds since this movement began, and until something else comes. */
  let [since, left] = [0, between(random, 2, 12)];
  let plan: Plan | null = null;
  let face: number | null = start.heading;
  let talk: Talk | null = null;
  /** Somebody is on the way to talk with this one. */
  let expects: Citizen | null = null;
  const head = { before: 0, now: 0, glance: 0, next: 1 };
  const seen = { before: 0, now: 0 };
  let isLeaving = false;
  let waits = false;

  function become(next: Doing) {
    doing = next;
    since = 0;
  }
  function free() {
    if (seat && taken.get(seat) === self) taken.delete(seat);
    seat = null;
  }
  function endTalk() {
    if (!talk) return;
    const { people } = talk;
    for (const one of people) one.hush();
  }

  /** The way from here: who comes from a bench first makes a step away from it. */
  function wayTo(to: { level: number; at: Vec3 }): Way | null {
    const at = body.at;
    if (!seat) return area.way({ level: body.level, at, heading: 0 }, to);
    const way = area.way({ level: body.level, at: seat.gate, heading: 0 }, to);
    return way && wayAlong([at, ...way.points]);
  }

  function goSit(): boolean {
    const near = area.seats
      .filter((one) => {
        const far = groundDistance(one.at, body.at);
        return one !== seat && one.level === body.level && far > 2 && far < 34 && !taken.has(one);
      })
      // Beside somebody who sits there alone they like it most.
      .map((one) => ({
        one,
        cost:
          groundDistance(one.at, body.at) +
          random() * 14 -
          (one.beside && taken.get(one.beside)?.doing === "sit" ? 8 : 0),
      }))
      .sort((a, b) => a.cost - b.cost);
    for (const { one } of near.slice(0, 3)) {
      const way = wayTo({ level: one.level, at: one.gate });
      if (!way) continue;
      free();
      taken.set(one, self);
      begin(wayAlong([...way.points, one.front]), { to: "sit", seat: one });
      return true;
    }
    return false;
  }

  function goTalk(people: readonly Citizen[]): boolean {
    const others = people.filter(
      (one) => one !== self && one.isAlone && groundDistance(one.body.at, body.at) < 24,
    );
    const other = others[Math.floor(random() * others.length)];
    if (!other || other.body.level !== body.level) return false;
    const from = headingTo(other.body.at, body.at);
    for (const turn of [0, 0.7, -0.7, 1.4, -1.4]) {
      const at = add(other.body.at, direction(from + turn), TALKS);
      if (!area.mayStand(body.level, at) || !area.paths.clear(body.level, other.body.at, at))
        continue;
      const way = wayTo({ level: body.level, at });
      if (!way || way.length > 40) continue;
      begin(way, { to: "talk", with: other });
      other.expect(self, way.length / look.pace + 4);
      return true;
    }
    return false;
  }

  function goSomewhere(): boolean {
    const to = area.somewhere({ level: body.level, at: body.at, heading: 0 }, random);
    const way = to && wayTo(to);
    if (!way) return false;
    // Some only pass by.
    const lasts = random() < 0.4 ? 0.2 : between(random, 4, 13);
    begin(way, { to: "stand", heading: to.heading, lasts });
    return true;
  }

  function begin(way: Way, next: Plan) {
    if (next.to !== "sit") free();
    else seat = null;
    plan = next;
    face = null;
    body.go(way);
    become("walk");
  }

  function decide({ people, calm }: Around) {
    left = between(random, 3, 9);
    if (calm) return;
    const wish = random();
    if (wish < 0.3 && goSit()) return;
    if (wish < 0.55 && goTalk(people)) return;
    // Nobody rests in the middle of a street: they try again at once.
    if (!goSomewhere() && area.isLane?.(body.at)) left = 0.3;
  }

  function arrive() {
    const now = plan;
    plan = null;
    become("stand");
    if (now?.to === "stand") {
      face = now.heading;
      left = now.lasts;
    } else if (now?.to === "sit") {
      seat = now.seat;
      face = seat.heading;
      // First they turn around.
      left = Infinity;
    } else if (now?.to === "talk") {
      left = 1;
      const other = now.with;
      if (other.isWaitingFor(self)) startTalk(self, other, between(random, 14, 40));
    }
  }

  /** To the side of a car, before it is there. */
  function flee({ at, way }: Danger): boolean {
    let [next, least] = [null as Danger["way"][number] | null, WIDE + 1];
    for (const one of way) {
      const far = groundDistance(one.at, body.at);
      if (far < least) [next, least] = [one, far];
    }
    if (!next) return false;
    const toward = direction(next.heading);
    const beside = (body.at.x - next.at.x) * toward.z - (body.at.z - next.at.z) * toward.x;
    if (Math.abs(beside) > WIDE) return false;
    const first = beside < 0 ? -1 : 1;
    const side = { x: toward.z, y: 0, z: -toward.x };
    for (const [to, on] of [
      [first, 0],
      [-first, 0],
      [first, 1.4],
      [first, -1.4],
      [-first, 1.4],
    ] as const) {
      const spot = add(add(body.at, side, to * 2.8 - beside), toward, on);
      if (!area.paths.isFree(body.level, spot)) continue;
      if (!area.paths.clear(body.level, body.at, spot)) continue;
      letGo();
      free();
      body.goStraight([spot]);
      plan = { to: "stand", heading: headingTo(spot, at), lasts: between(random, 1.5, 4) };
      become("run");
      return true;
    }
    return false;
  }

  /** Ends what others count on. */
  function letGo() {
    endTalk();
    if (plan?.to === "talk") plan.with.expect(null, 1);
    if (plan?.to === "sit" && taken.get(plan.seat) === self) taken.delete(plan.seat);
    plan = null;
  }

  function stepAside(visitor: Vec3): boolean {
    const from = headingTo(visitor, body.at);
    for (const turn of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4]) {
      const spot = { ...add(visitor, direction(from + turn), 1.5), y: body.at.y };
      if (!area.mayStand(body.level, spot) || !area.paths.clear(body.level, body.at, spot))
        continue;
      const lasts = Math.max(2, Math.min(left, 12));
      endTalk();
      begin(wayAlong([body.at, spot]), { to: "stand", heading: headingTo(spot, visitor), lasts });
      return true;
    }
    return false;
  }

  const isSame = (a: Vec3, b: Vec3) => Math.abs(a.y - b.y) < 1.6;

  /** The nearest one who stands or walks before it, so it goes around them. */
  function inTheWay({ visitor, guides, people }: Around): Vec3 | null {
    const { x, z } = direction(body.view().heading);
    let [found, least] = [null as Vec3 | null, 2.4];
    const look = (at: Vec3) => {
      const [dx, dz] = [at.x - body.at.x, at.z - body.at.z];
      const far = Math.hypot(dx, dz);
      if (far < least && isSame(at, body.at) && dx * x + dz * z > -0.4) [found, least] = [at, far];
    };
    if (visitor) look(visitor.at);
    guides.forEach(look);
    const isGoal = plan?.to === "talk" ? plan.with : null;
    for (const one of people) if (one !== self && one !== isGoal) look(one.body.at);
    return found;
  }

  /** At the edge of a street they wait until the car is gone. */
  function mustWait({ danger }: Around) {
    if (!danger || danger.speed < 1.5 || !area.isLane || area.isLane(body.at)) return false;
    if (groundDistance(danger.at, body.at) > 9 + danger.speed * 2.4) return false;
    const { heading } = body.view();
    return [0.7, 1.4].some((by) => area.isLane!(add(body.at, direction(heading), by)));
  }

  /** Where the head looks, from its body: to the visitor, or a little around. */
  function turnHead({ visitor }: Around) {
    head.before = head.now;
    head.next -= STEP;
    if (head.next < 0) {
      head.next = between(random, 1.5, 5);
      head.glance = random() < 0.45 ? 0 : between(random, -0.6, 0.6);
    }
    let to = doing === "stand" || doing === "sit" ? head.glance : 0;
    if (talk) to *= 0.4;
    if (visitor && doing !== "run" && isSame(visitor.at, body.at)) {
      const spot = seat && doing === "sit" ? seat.at : body.at;
      const far = groundDistance(visitor.at, spot);
      const turn = turnBetween(body.view().heading, headingTo(spot, visitor.at));
      const notices = doing === "walk" ? NOTICES * 0.7 : NOTICES;
      if (far < notices && far > 0.4 && Math.abs(turn) < 1.9) to = clamp(turn, -NECK, NECK);
    }
    head.now += clamp((to - head.now) * 5, -3.2, 3.2) * STEP;
  }

  const self: Citizen = {
    id,
    look,
    body,
    get doing() {
      return doing;
    },
    get seat() {
      return seat;
    },
    get talk() {
      return talk;
    },
    get speaks() {
      return talk !== null && talk.people[talk.speaks] === self;
    },
    get isAlone() {
      return doing === "stand" && !talk && !expects && !plan && !seat && left > 1 && !isLeaving;
    },
    get isGone() {
      return isLeaving && seen.now === 0;
    },
    get isLeaving() {
      return isLeaving;
    },
    expect(other: Citizen | null, seconds: number) {
      expects = other;
      left = seconds;
    },
    isWaitingFor: (other: Citizen) => expects === other && doing === "stand",
    join(next: Talk) {
      talk = next;
      expects = null;
      left = next.left;
      if (doing !== "sit") {
        const other = next.people.find((one) => one !== self)!;
        face = headingTo(body.at, other.body.at);
      }
    },
    hush() {
      talk = null;
      left = between(random, 0.4, 3);
    },
    leave() {
      isLeaving = true;
    },
    dispose() {
      letGo();
      expects = null;
      free();
    },
    appear() {
      seen.before = seen.now = 1;
    },
    hurry() {
      left = 0;
    },

    begin() {
      body.begin();
      seen.before = seen.now;
    },
    step(around: Around) {
      since += STEP;
      left -= STEP;
      seen.now = clamp(seen.now + (isLeaving ? -STEP : STEP) / FADES, 0, 1);
      const { visitor, danger, calm } = around;
      const isUp = doing === "stand" || doing === "walk";
      if (danger && isUp && area.isLane) flee(danger);

      if (talk && talk.people[0] === self) {
        talk.left -= STEP;
        talk.turn -= STEP;
        if (talk.turn < 0) {
          talk.speaks = talk.speaks ? 0 : 1;
          talk.turn = between(random, 2.5, 6.5);
        }
        if (talk.left < 0 && !calm) endTalk();
      }
      switch (doing) {
        case "stand": {
          if (seat) {
            const turn = turnBetween(body.view().heading, seat.heading);
            if (Math.abs(turn) < 0.12) become("sitDown");
            break;
          }
          const tooNear =
            visitor !== null &&
            isSame(visitor.at, body.at) &&
            groundDistance(visitor.at, body.at) < TOO_NEAR;
          if (tooNear && since > 0.25 && stepAside(visitor.at)) break;
          if (left < 0 && !talk) {
            expects = null;
            decide(around);
          }
          break;
        }
        case "walk":
        case "run": {
          if (!body.walking) arrive();
          else if (doing === "walk" && since > 0.3) {
            // A car stands there now, or somebody closed the way.
            const { heading } = body.view();
            const ahead = add(body.at, direction(heading), 0.9);
            const isShort = body.left < 1.5;
            if (area.isLane && !isShort && !area.paths.isFree(body.level, ahead) && since > 1) {
              const isBlocked = !area.paths.isFree(body.level, body.at);
              if (!isBlocked) {
                body.stop();
                letGo();
                become("stand");
                left = 0.6;
              }
            }
          }
          break;
        }
        case "sitDown":
          if (since < LASTS.sitDown) break;
          become("sit");
          left = between(random, 16, 50);
          greet();
          break;
        case "sit":
          if (left < 0 && !talk && !calm) become("getUp");
          else if (!talk && since > 1) greet();
          break;
        case "getUp":
          if (since < LASTS.getUp) break;
          become("stand");
          // `seat` is still known: the way begins at its gate.
          left = 0;
          decide(around);
          if ((doing as Doing) === "stand") {
            // Nowhere to go: one step away from the bench.
            const from = seat!;
            free();
            begin(wayAlong([from.front, from.gate]), { to: "stand", heading: null, lasts: 2 });
          }
          break;
      }
      waits = doing === "walk" && mustWait(around);
      const pace = doing === "run" ? FLEES : waits ? 0 : look.pace;
      body.step(pace, face, doing === "walk" && !waits ? inTheWay(around) : null);
      if (danger) pushed(danger);
      turnHead(around);
    },

    view(at = 1) {
      const { at: spot, heading } = body.view(at);
      const place = area.height ? { ...spot, y: area.height(spot) } : spot;
      const [down, up] = [since / LASTS.sitDown, since / LASTS.getUp];
      const part =
        doing === "sit"
          ? 1
          : doing === "sitDown"
            ? soft(down * 1.5)
            : doing === "getUp"
              ? 1 - soft(up * 1.5 - 0.5)
              : 0;
      return {
        at: seat && part > 0 ? mixVec(place, seat.at, part) : place,
        heading,
        head: mix(head.before, head.now, at),
        seen: mix(seen.before, seen.now, at),
        speed: body.speed,
        since,
      };
    },
  };

  /** Two on one bench begin to talk after a while. */
  function greet() {
    const other = seat?.beside && taken.get(seat.beside);
    if (!other || other.doing !== "sit" || other.talk || random() > STEP * 0.7) return;
    startTalk(self, other, between(random, 14, 36));
  }

  /** It is never under a car: whatever happens, the car pushes it to the side. */
  function pushed({ rounds }: Danger) {
    for (const { x, z } of rounds) {
      const [dx, dz] = [body.at.x - x, body.at.z - z];
      const far = Math.hypot(dx, dz);
      if (far > PUSHED) continue;
      const by = (PUSHED - far) / (far || 1);
      body.carry({ x: dx * by, y: 0, z: dz * by });
    }
  }

  if (isSeat) taken.set(start, self);
  return self;
}

const soft = (part: number) => {
  const t = clamp(part, 0, 1);
  return t * t * (3 - 2 * t);
};

export function startTalk(one: Citizen, other: Citizen, seconds: number) {
  const talk: Talk = { people: [one, other], speaks: 0, turn: 3, left: seconds };
  one.join(talk);
  other.join(talk);
}
