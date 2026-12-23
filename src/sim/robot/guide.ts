import type { Ground } from "../../city/kit/collision.ts";
import { stopsOf, type Stop } from "../../city/kit/stops.ts";
import type { Layout } from "../../city/kit/types.ts";
import type { Lines } from "../../content/schema.ts";
import type { Elevator, Rider } from "../elevator/elevator.ts";
import { STEP } from "../loop.ts";
import { standingIn } from "../nav/standing.ts";
import { wayTo } from "../nav/way.ts";
import { groundDistance, headingTo, inside, place, vec, type Vec3 } from "../space.ts";
import { createBody } from "./body.ts";
import { createSight, type Seen } from "./sight.ts";
import { createSpeech, type Memory } from "./speech.ts";

/** What the visitor asked for. */
export type Mode = "none" | "lead" | "follow" | "to";
/** What the robot does at this moment. */
export type GuideState =
  | "idle"
  | "greeting"
  | "leading"
  | "waiting"
  | "following"
  | "presenting"
  | "riding"
  | "climbing"
  | "returning";
export type Choice = "lead" | "follow" | "here" | "more" | "repeat" | "stop";

export type GuidePlace = { layout: Layout; ground: Ground; lines: Lines };

/** Metres per second. The visitor walks at 6.2 and runs at 8.6. */
const PACE = { calm: 3, lead: 6, hurry: 9.6 };
/** Leading, it waits when the visitor is further behind than this, until they are nearer again. */
const BEHIND = { far: 7.5, near: 4.5 };
/** Near enough to begin to explain. */
const HEARS = 6.5;
/** Following, it comes when the visitor is further away than this. */
const LOOSE = 3.3;
/** Seconds between the end of a line and the next thing. */
const PAUSE = 0.9;
/** An elevator waits for the robot of a visitor who already chose a floor for at most this long. */
const COURTESY = 1.5;
/** Somebody who comes back so soon has not really left. */
const AWAY = 30;
/** Seconds on another floor than the visitor. Then something is wrong. */
const LOST = 40;

export type Guide = ReturnType<typeof createGuide>;

/**
 * The robot of a building. One rule comes first: it leaves the floor of the visitor only together with
 * them or to reach them, except when they sent it back to its desk. By itself it takes the stairs, so it
 * never waits for an elevator and never takes one away. It never leaves the building: to somebody in the yard it
 * speaks through a loudspeaker, and stands by the side door.
 */
export function createGuide(
  { layout, ground, lines }: GuidePlace,
  lifts: Elevator[],
  memory: Memory,
  /** Whether the visitor could see something at a place in the world. */
  isSeen: (at: Vec3) => boolean = () => false,
) {
  const { id } = layout.building;
  const { paths, mayStand, beside, lobbies } = standingIn(layout);
  const stops = stopsOf(layout);
  const yard = layout.rooms.find(({ type }) => type === "outdoor")?.area;
  /** Where it stands while the visitor is in the yard. */
  const byYard = layout.bays.find(({ open }) => open)?.guide && {
    level: 0,
    at: layout.bays.find(({ open }) => open)!.guide.at,
  };
  const sight = createSight(layout);
  const speech = createSpeech(lines, memory);
  const body = createBody(paths, { ...layout.desk, level: 0 });

  let mode: Mode = "none";
  let state: GuideState = "idle";
  let seen: Seen | null = null;
  let isReading = false;
  let pace = 0;
  let face: number | null = null;

  // This visit.
  let engaged = false;
  let saidGoodbye = false;
  /** When the visitor left, in seconds of the game. */
  let leftAt = -Infinity;
  let clock = 0;
  let greeting = false;
  /** The visitor came to it and wants to say something. */
  let asked = false;
  let waving = 0;
  let isWaiting = false;
  /** Seconds near a stop without standing on it. */
  let arriving = 0;
  /** Stops of this tour that are explained, and whether the visitor asked to hear everything again. */
  let done = new Set<string>();
  let again: Set<string> | null = null;

  /** Where it goes in the mode "to", and what comes after it. */
  let target: Stop | null = null;
  let before: Mode = "none";
  /** What it explains now. */
  let stage: { stop: Stop; line: string } | null = null;
  /** After explaining something it stays for a moment before it goes back. */
  let stay: { level: number; at: Vec3; room: string | null; time: number } | null = null;
  let after: { line: string; wait: number } | null = null;

  /** The cabin it is in, or walks into or out of. */
  let ride: {
    lift: Elevator;
    index: number;
    phase: "in" | "stand" | "out";
    from: number;
    /** Seconds since the doors are open. */
    open: number;
  } | null = null;
  let courtesy = 0;
  let goal: { level: number; at: Vec3 } | null = null;
  let nearby: { level: number; at: Vec3; time: number } | null = null;
  /** Instead of a place where the visitor stands now. */
  let aside: { of: Vec3; at: Vec3 } | null = null;
  let apart = 0;
  let rescues = 0;

  const toWorld = (at: Vec3) => {
    const there = place(at, ground.at, ground.heading);
    // The ground floor lies a little above the street.
    return body.level === 0 && at.y < 0.02 ? { ...there, y: ground.at.y + 0.02 } : there;
  };
  const toLocal = (at: Vec3) => inside(at, ground.at, ground.heading);
  const lineOf = (place: string, kind: string) => `${place}.${kind}`;
  const floorLine = (level: number) => `${id}.${level}.floor`;
  const visitor = () => seen!;
  const distance = () => groundDistance(body.at, visitor().at);
  const toward = (at: Vec3) => headingTo(body.at, at);

  /** A tour that the visitor asked to hear again may repeat each line once. */
  function say(line: string, options: { asked?: boolean; after?: boolean } = {}) {
    if (again && !again.has(line)) {
      again.add(line);
      return speech.say(line, { ...options, asked: true });
    }
    return speech.say(line, options);
  }

  // Walking

  /** Goes somewhere, and says whether it stands there. */
  function travel(to: { level: number; at: Vec3 }, speed: number): boolean {
    pace = speed;
    const isNew = !goal || goal.level !== to.level || groundDistance(goal.at, to.at) > 0.3;
    if (!isNew && !body.walking) return true;
    if (isNew || body.stuck > 5) {
      const way = wayTo(paths, body.spot, to);
      if (!way) return false;
      if (!body.flight && body.level === to.level && way.length < 0.05) {
        body.stop();
        goal = to;
        return true;
      }
      body.go(way);
      goal = to;
    }
    return false;
  }
  /** Stops here, or at the next place where it is not in the way. */
  function halt(): boolean {
    if (!body.walking) return true;
    if (body.flight || !mayStand(body.level, body.at)) return false;
    body.stop();
    goal = null;
    return true;
  }
  /** Goes to a place to stand. If the visitor stands exactly there, it stands beside them. */
  function stand(level: number, at: Vec3, speed: number) {
    const near = visitor().level === level ? groundDistance(visitor().at, at) : Infinity;
    if (near > 1.6 || aside?.of.y !== at.y || groundDistance(aside.of, at) > 0.1) aside = null;
    if (near < 0.8 && !aside) {
      const free = beside(level, visitor(), body.at);
      if (free) aside = { of: at, at: free };
    }
    return travel({ level, at: aside?.at ?? at }, speed);
  }

  /** Stays near the visitor, beside them rather than behind. */
  function keepNear() {
    const { at, level, speed } = visitor();
    const gap = distance();
    const inTheWay = gap < 0.9 && !body.walking;
    if (nearby) nearby.time -= STEP;
    if (nearby?.level !== level) nearby = null;
    const moved = nearby && groundDistance(nearby.at, at) > LOOSE;
    if (
      !nearby ||
      inTheWay ||
      (moved && nearby.time <= 0) ||
      (gap > LOOSE && !body.walking && nearby.time <= 0)
    ) {
      const spot = beside(level, visitor(), body.at);
      if (!spot) return;
      nearby = { level, at: spot, time: 0.35 };
    }
    const there = travel(
      { level, at: nearby.at },
      Math.min(PACE.hurry, Math.max(PACE.calm, speed + (gap - 2) * 2)),
    );
    if (there) face = toward(at);
  }

  /** Runs after a visitor who is on another floor, or on the way there. */
  function catchUp() {
    const { level, flight } = visitor();
    state = "climbing";
    const floor = flight?.up ? level + 1 : level;
    if (stage && stage.stop.level !== floor) {
      stage = null;
      if (mode === "to") endOfTarget();
    }
    const there = travel({ level: floor, at: lobbies[floor]! }, PACE.hurry);
    if (there) face = toward(visitor().at);
    if (flight && body.flight && !speech.busy) say(lineOf(id, "stairs"));
  }

  // Elevators

  const cabinPoint = (index: number, level: number, local: Vec3) => {
    const shaft = layout.shafts[index]!;
    return place(local, vec(shaft.at.x, layout.levels[level], shaft.at.z), shaft.heading);
  };
  const landing = (index: number, level: number) =>
    paths.nodes[paths.find(`${level}.elevator-${index}`)]!.at;
  /** Beside the doors, where nobody has to walk around it. */
  function beforeDoors(index: number, level: number): Vec3 {
    const { depth } = layout.shafts[index]!;
    const places = [1.45, -1.45, 1.9, -1.9].flatMap((x) =>
      [1.1, 1.7].map((z) => cabinPoint(index, level, vec(x, 0, depth / 2 + z))),
    );
    return (
      places.find((at) => mayStand(level, at) && paths.clear(level, at, landing(index, level))) ??
      lobbies[level]!
    );
  }
  const isOpenHere = (lift: Elevator) => lift.state === "open" && lift.level === body.level;

  function enter(lift: Elevator, index: number) {
    const { depth } = layout.shafts[index]!;
    const at = (local: Vec3) => cabinPoint(index, body.level, local);
    ride = { lift, index, phase: "in", from: body.level, open: 0 };
    goal = null;
    // Its own corner at the back, so the middle is free for people.
    body.goStraight([
      landing(index, body.level),
      at(vec(0, 0, depth / 2 - 0.5)),
      at(vec(-0.8, 0, -depth / 2 + 0.55)),
    ]);
  }
  function leave() {
    const { lift, index } = ride!;
    // By a closed door nobody comes out. A cabin that stands still can open it.
    if (lift.state !== "open") {
      if (lift.state === "idle" || lift.state === "closing") lift.hold();
      return;
    }
    const { level } = lift;
    body.setLevel(level);
    body.goStraight([
      cabinPoint(index, level, vec(0, 0, layout.shafts[index]!.depth / 2 - 0.5)),
      landing(index, level),
    ]);
    ride!.phase = "out";
    goal = null;
  }

  /** Everything while it is in a cabin. */
  function inCabin() {
    const { lift, index } = ride!;
    const { cabin, level, flight } = visitor();
    const together = cabin === lift;
    pace = PACE.calm;
    state = "riding";
    if (ride!.phase === "out") {
      lift.hold();
      if (!body.walking) ride = null;
      return;
    }
    if (ride!.phase === "in") {
      // The doors stay open for it, which takes about a second.
      lift.hold();
      if (!body.walking) ride!.phase = "stand";
      return;
    }
    face = layout.shafts[index]!.heading;
    const isOpen = lift.state === "open";
    ride!.open = isOpen ? ride!.open + STEP : 0;
    if (isOpen || lift.state === "opening") body.setLevel(lift.level);
    if (mode === "none") return leave();

    if (together) {
      if ((isOpen || lift.state === "opening") && lift.level !== ride!.from) announce();
      if (!isOpen || mode === "follow") return;
      const next = destination();
      if (!next || next.level === lift.level) {
        // Arrived. The visitor goes first, but they may also wait for the robot.
        if (ride!.open > 1.8) leave();
      } else if (lift.going.length === 0 && ride!.open > 0.4) lift.call(next.level);
      return;
    }
    const isHere = level === body.level && !flight && visitor().inside;
    const next = isHere && mode !== "follow" ? destination() : null;
    if (!next || next.level === body.level) return leave();
    // It holds the doors for somebody who is still on their way.
    if (lift.state !== "moving") lift.hold();
    if (distance() > 3) face = toward(visitor().at);
  }

  /** Takes the elevator with the visitor. */
  function goByElevator() {
    const { cabin } = visitor();
    const lift =
      cabin ??
      lifts
        .map((lift, index) => ({ lift, far: groundDistance(body.at, landing(index, body.level)) }))
        .sort((a, b) => a.far - b.far)[0]!.lift;
    const index = lifts.indexOf(lift);
    const spot = beforeDoors(index, body.level);
    const there = travel({ level: body.level, at: spot }, PACE.lead);
    const far = groundDistance(body.at, spot);
    state = there ? "waiting" : "leading";
    if (there) face = toward(visitor().at);
    if (cabin) joinCabin(cabin, far);
    else if (
      far < 5 &&
      distance() < 12 &&
      !(lift.level === body.level && ["open", "opening"].includes(lift.state))
    ) {
      if (!lift.going.includes(body.level)) lift.call(body.level);
    }
    if (far < 1.6 && isOpenHere(lift) && (cabin || distance() < 9)) enter(lift, index);
  }
  /** The visitor is in a cabin already: a short moment for the robot, and not more. */
  function joinCabin(cabin: Elevator, far: number) {
    if (!isOpenHere(cabin) || far > 6) return;
    courtesy += STEP;
    if (courtesy < COURTESY) cabin.hold();
  }

  // Explaining

  /** Says where they are, once on each floor. */
  function announce() {
    const line = floorLine(visitor().level);
    if (again ? !again.has(line) : !speech.isTold(line)) say(line, { after: speech.busy });
  }
  function present(stop: Stop, line: string, asked = false) {
    stage = { stop, line };
    say(line, { asked, after: speech.busy });
  }
  /** Stands beside the exhibit until everything is said. Answers whether it is over. */
  function explain(speed: number): boolean {
    const { stop, line } = stage!;
    state = "presenting";
    if (stand(stop.level, stop.at, speed)) face = toward(visitor().at);
    if (speech.isPlanned(line) || speech.quiet < PAUSE || isReading) return false;
    done.add(stop.id);
    stage = null;
    return true;
  }

  /** The next stop: on this floor first, then further up, and only then what is left below. */
  function nextStop(): Stop | null {
    const { level, room, since } = visitor();
    const left = stops.filter((stop) => !done.has(stop.id));
    const here = left.filter((stop) => stop.level === level);
    // Somebody who is looking at another room already gets that one first.
    const own = here.find((stop) => stop.id === room);
    if (own && isWaiting && since > 2.5) return own;
    return here[0] ?? left.find((stop) => stop.level > level) ?? left[0] ?? null;
  }
  /** Where the tour goes now. Its end is the entrance. */
  function destination(): { level: number; at: Vec3; stop: Stop | null } | null {
    if (mode === "to") return target && { level: target.level, at: target.at, stop: target };
    if (mode !== "lead") return null;
    const stop = nextStop();
    return stop
      ? { level: stop.level, at: stop.at, stop }
      : { level: 0, at: layout.greeting.at, stop: null };
  }

  // The modes

  function lead() {
    const { at, level, flight, cabin, room } = visitor();
    const goesOn = destination()?.level !== level;
    if (goesOn && cabin?.level === body.level && cabin.state !== "moving") return goByElevator();
    if (flight || level !== body.level || body.flight) return catchUp();
    if (stage) {
      if (explain(PACE.lead) && mode === "to") endOfTarget();
      return;
    }
    if (mode === "lead") announce();
    const next = destination();
    if (!next) return;
    if (next.level !== level) return goByElevator();

    const gap = distance();
    const isAhead = groundDistance(at, next.at) > groundDistance(body.at, next.at);
    if (gap > BEHIND.far && isAhead) isWaiting = true;
    if (gap < BEHIND.near || !isAhead) isWaiting = false;
    if (isWaiting && halt()) {
      state = "waiting";
      face = toward(at);
      return;
    }
    state = "leading";
    const there = stand(next.level, next.at, gap > BEHIND.near ? PACE.lead * 0.8 : PACE.lead);
    // Somebody who keeps standing in its place hears it from where it can stand.
    arriving = groundDistance(body.at, next.at) < 2.6 ? arriving + STEP : 0;
    if (!there && arriving < 2) return;
    arriving = 0;
    face = toward(at);
    if (gap > HEARS && room !== next.stop?.id) {
      state = "waiting";
      isWaiting = true;
      return;
    }
    if (next.stop) return present(next.stop, lineOf(next.stop.id, "room"), mode === "to");
    // The end of the tour.
    goodbye();
    mode = "none";
    stay = { level: 0, at: next.at, room: null, time: 12 };
  }
  function endOfTarget() {
    const stop = target!;
    target = null;
    mode = before;
    if (mode === "none") stay = { level: stop.level, at: stop.at, room: visitor().room, time: 20 };
  }

  function follow() {
    const { level, flight, cabin, room, since } = visitor();
    if (cabin) {
      if (cabin.level === body.level && cabin.state !== "moving") return goByElevator();
      return catchUp();
    }
    if (flight || level !== body.level || body.flight) return catchUp();
    announce();
    if (stage && stage.stop.id !== room) stage = null;
    if (stage) {
      explain(PACE.lead);
      return;
    }
    const stop = stops.find((stop) => stop.id === room);
    const line = stop && lineOf(stop.id, "room");
    if (stop && line && !speech.isTold(line) && since > 0.4) return present(stop, line);
    state = "following";
    if (!visitor().outdoors) return keepNear();
    if (travel(byYard!, PACE.lead)) face = toward(visitor().at);
  }

  function byItself() {
    const { at, level } = visitor();
    if (greeting) {
      state = "greeting";
      if (stand(0, layout.greeting.at, PACE.calm)) face = toward(at);
      const { inside: isHere, outdoors } = visitor();
      const isFar = !outdoors && groundDistance(at, layout.greeting.at) > 9;
      const isGone = level !== 0 || !isHere || isFar;
      if (!isGone && speech.quiet < 25) return;
      greeting = false;
      if (isGone) speech.hush();
    }
    if (stay) {
      stay.time -= STEP;
      const isAlone = level !== stay.level || distance() > 10;
      if (stay.time <= 0 && !speech.busy) stay = null;
      else if (isAlone || (stay.room && visitor().room !== stay.room)) stay = null;
      else {
        state = stand(stay.level, stay.at, PACE.calm) ? "waiting" : "returning";
        face = toward(at);
        return;
      }
    }
    if (asked && halt()) {
      state = "waiting";
      face = toward(at);
      return;
    }
    const there = stand(0, layout.desk.at, PACE.lead * 0.75);
    state = there ? "idle" : "returning";
    const isNear = visitor().inside && level === 0 && distance() < 9;
    if (there) face = isNear ? toward(at) : layout.desk.heading;
  }

  // Coming and leaving

  function goodbye() {
    if (saidGoodbye) return;
    saidGoodbye = true;
    waving = 2.4;
    say(lineOf(id, "goodbye"));
  }
  function arrive() {
    if (clock - leftAt < AWAY) return;
    engaged = false;
    saidGoodbye = false;
    again = null;
    waving = 2.4;
    greeting = true;
    speech.hush();
    const isKnown = memory.visited.has(id);
    memory.visited.add(id);
    say(lineOf(id, isKnown ? "again" : "greeting"));
  }
  function depart() {
    if (engaged) goodbye();
    leftAt = clock;
    greeting = false;
    asked = false;
    stage = null;
    stay = null;
    target = null;
    mode = "none";
  }

  function begin(next: Mode) {
    engaged = true;
    asked = false;
    greeting = false;
    stage = null;
    stay = null;
    nearby = null;
    isWaiting = false;
    mode = next;
  }

  return {
    id,
    name: layout.building.robot.name,
    building: layout.building,
    speech,
    stops,
    body,

    /** It takes part in the elevators and the doors like everybody else. */
    rider: {
      get at() {
        return toWorld(body.at);
      },
      carry: (by) => body.carry(by),
      rescue(to) {
        const at = toLocal(to.at);
        const level = layout.levels.findLastIndex((height) => at.y > height - 0.5);
        body.put({ at, heading: to.heading - ground.heading, level: Math.max(0, level) });
        ride = null;
        goal = null;
      },
    } satisfies Rider,

    begin: () => body.begin(),
    step(now: {
      at: Vec3;
      heading: number;
      speed: number;
      cabin: Elevator | null;
      reading: boolean;
      /** Seconds since the game began. */
      time: number;
    }) {
      const wasInside = seen?.inside ?? false;
      seen = sight.look({
        at: toLocal(now.at),
        heading: now.heading - ground.heading,
        speed: now.speed,
        cabin: now.cabin && lifts.includes(now.cabin) ? now.cabin : null,
      });
      isReading = now.reading;
      clock = now.time;
      if (seen.inside && !wasInside) arrive();
      if (!seen.inside && wasInside) depart();
      waving -= STEP;
      if (!seen.cabin || seen.cabin.state === "moving") courtesy = 0;
      speech.step();
      if (mode === "none" && speech.busy && distance() > 30 && !seen.outdoors) speech.hush();

      const { depth } = layout.building.size;
      const atDoor = seen.level === 0 && seen.at.z > depth / 2 - 2.4 && Math.abs(seen.at.x) < 3;
      if (engaged && seen.inside && atDoor && seen.outward > 1) goodbye();

      if (after && (after.wait -= STEP) <= 0) {
        say(after.line, { after: true });
        after = null;
      }

      if (asked && (distance() > 5 || seen.level !== body.level)) asked = false;

      face = null;
      pace = 0;
      if (ride) inCabin();
      else if (mode === "lead" || mode === "to") lead();
      else if (mode === "follow") follow();
      else byItself();
      if (state !== "waiting" && state !== "leading") isWaiting = false;

      // It should never happen, but nobody waits for a robot that got lost.
      const isApart = mode !== "none" && !seen.cabin && !seen.flight && seen.level !== body.level;
      apart = isApart ? apart + STEP : 0;
      if (apart > LOST) {
        const at = lobbies[seen.level]!;
        if (!isSeen(toWorld(at)) && !isSeen(toWorld(body.at))) {
          rescues++;
          apart = 0;
          ride = null;
          goal = null;
          body.put({ level: seen.level, at, heading: toward(seen.at) });
        }
      }
      body.step(pace, face, seen.level === body.level || seen.flight ? seen.at : null);
    },

    /** The visitor chooses something. It works from every place in the building. */
    choose(choice: Choice) {
      if (!seen?.inside) return;
      if (choice === "repeat") return speech.repeat();
      if (choice === "more") {
        const line = this.more;
        if (line) speech.say(line, { asked: true });
        return;
      }
      if (choice === "stop") {
        speech.hush();
        begin("none");
        engaged = true;
        return;
      }
      speech.hush();
      if (choice === "here") {
        const stop = stops.find((stop) => stop.id === seen!.room);
        const back = mode === "to" ? before : mode;
        begin("to");
        before = back;
        const { level } = seen;
        // In the lobby it tells about the floor, wherever the visitor stands.
        target = stop ?? {
          id: `${id}.${level}`,
          level,
          name: layout.building.floors[level]!.title,
          at: beside(level, seen, body.at) ?? body.at,
          heading: 0,
          shows: null,
        };
        present(target, stop ? lineOf(stop.id, "room") : floorLine(level), true);
        return;
      }
      begin(choice);
      if (choice === "lead") {
        // What the visitor heard already is left out, except when they heard everything.
        done = new Set(
          stops.filter(({ id: stop }) => speech.isTold(lineOf(stop, "room"))).map(({ id }) => id),
        );
        again = null;
        if (done.size === stops.length) {
          done = new Set();
          again = new Set();
          saidGoodbye = false;
        }
      }
    },
    /** Leads to one room and explains it. */
    takeTo(room: string) {
      const stop = stops.find((stop) => stop.id === room);
      if (!stop || !seen?.inside) return;
      const back = mode === "to" ? before : mode;
      speech.hush();
      begin("to");
      before = back;
      target = stop;
    },
    /** The visitor used an exhibit. There may be something to say about what happened. */
    used(exhibit: string) {
      const line = lineOf(exhibit.split(".").slice(0, -1).join("."), "after");
      const isHere = seen?.level === body.level && (distance() < 12 || seen.outdoors);
      if (isHere && (mode !== "none" || stay) && speech.isWritten(line) && !speech.isTold(line)) {
        after ??= { line, wait: 1.6 };
      }
    },

    get mode() {
      return mode;
    },
    get state() {
      return state;
    },
    get level() {
      return body.level;
    },
    /** It asks the visitor what they want. */
    get asks() {
      return (greeting || asked) && Boolean(seen?.inside);
    },
    /** The visitor speaks to it, where it stands. */
    ask() {
      asked = true;
    },
    get isVisited() {
      return Boolean(seen?.inside);
    },
    /** Whether somebody is in its yard, which is not a part of the building. */
    hasInYard(at: Vec3) {
      if (!yard) return false;
      const { x, z } = toLocal(at);
      return x > yard.x0 && x < yard.x1 && z > yard.z0 && z < yard.z1;
    },
    /** Nobody is here and nothing moves. */
    get isQuiet() {
      return !seen?.inside && state === "idle" && !speech.busy && !body.walking;
    },
    /** The line that tells more about the place of the visitor, if there is one. */
    get more() {
      const place = stage?.stop.id ?? seen?.room;
      const line = place ? lineOf(place, "more") : null;
      return line && speech.isWritten(line) ? line : null;
    },
    /** What it points at, in the world. */
    get pointsAt() {
      const shows = stage && !body.walking && speech.current?.id === stage.line && stage.stop.shows;
      return shows ? toWorld(shows) : null;
    },
    get isWaving() {
      return waving > 0;
    },
    get isTalking() {
      return Boolean(speech.current?.text);
    },
    /** How often it had to appear somewhere without walking there. It should always be 0. */
    get rescues() {
      return rescues;
    },
    view(between = 1) {
      const { at, heading } = body.view(between);
      return { at: toWorld(at), heading: heading + ground.heading };
    },
  };
}
