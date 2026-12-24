import { plaza } from "@/city/data/plaza";
import { land } from "@/city/data/land";
import type { Sound } from "@/lib/audio/bank";
import type { Game } from "@/sim/game";
import type { Citizen, Doing } from "@/sim/crowd/citizen";
import type { ElevatorState } from "@/sim/elevator/elevator";
import type { Noise } from "@/sim/noises";
import { SPEED, type Motion } from "@/sim/player/player";
import { PEOPLE } from "@/sim/people";
import type { Guide } from "@/sim/robot/guide";
import { clamp, mix, place, toWorld, turnBetween, vec, type Vec3 } from "@/sim/space";
import { boom, RATE } from "./boom";
import { createJoints, type MoveId, type Mover } from "./joints";
import { createVoice, distance, listenerOf, near, side, type Listener, type Voice } from "./place";
import { Player, toBuffer } from "./player";
import { createSurf } from "./surf";

/** How loud the parts are, compared with each other. */
const MIX = {
  birds: 0.3,
  crickets: 0.13,
  frogs: 0.2,
  leaves: 0.2,
  fountain: 0.55,
  fall: 0.95,
  shore: 0.2,
  crowd: 0.24,
  voice: 1.05,
  room: 0.16,
  lift: 0.35,
  motor: 0.13,
  step: 0.3,
  others: 0.13,
  /** The motors in the joints: of the visitor, of the people and of the guides. */
  own: 0.065,
  joints: 0.06,
  guide: 0.09,
  turn: 0.022,
  /** Soles that slide on the ground, and the air at the second and the third speed. */
  scrape: 0.16,
  rush: 0.1,
  /** The air that closes behind somebody at their highest speed. */
  boom: 0.42,
  water: 0.4,
  splash: 0.6,
  slides: 0.16,
  doors: 0.3,
  chime: 0.14,
};
/** At so many metres a sound has a quarter of its power. */
const HALF = {
  fountain: 13,
  fall: 26,
  shore: 9,
  voice: 3.2,
  step: 3.5,
  doors: 4,
  lift: 3.5,
  motor: 3,
  boom: 24,
};
/** Nobody can follow more than so many people who talk at once. */
const VOICES = { most: 4, reach: 17, all: 5 };
/** Seconds between two looks at what changes slowly. */
const SLOW = 0.2;
/** Metres between two steps of an inhabitant of usual size. */
const PACE = 0.72;
/** The same for a guide, whose legs are longer. */
const STRIDE = 0.75 * PEOPLE;
/** What is heard of the joints when somebody begins something: the move, after how many seconds, and how fast. */
const BEGINS: Partial<Record<Motion | Doing, readonly (readonly [MoveId, number, number])[]>> = {
  jump: [["push", 0, 1]],
  // Both legs at once, and with everything they have.
  leap: [
    ["push", 0, 0.82],
    ["push", 0.03, 1.24],
  ],
  // They roll up, and open again.
  flip: [
    ["push", 0, 1.1],
    ["give", 0.06, 1.5],
    ["push", 0.42, 1.3],
  ],
  slide: [["give", 0, 0.9]],
  sitDown: [["lower", 0.05, 1]],
  getUp: [["raise", 0, 1]],
  getIn: [["lower", 0, 1.35]],
  getOut: [["raise", 0, 1.35]],
  interact: [
    ["arm", 0, 1],
    ["arm", 0.5, 0.85],
  ],
  // To the goggles, up to the eyes, and to the remote.
  fly: [
    ["arm", 0, 1],
    ["arm", 0.34, 1.1],
    ["arm", 0.86, 0.95],
  ],
};

type Ground = "stone" | "floor" | "grass" | "water";

export type CityNoises = ReturnType<typeof createCityNoises>;

/** Everything around the visitor: water, birds, wind, the night, people, steps, doors and elevators. */
export function createCityNoises(ctx: BaseAudioContext, out: AudioNode, sounds: Sound[]) {
  const buffers = new Map(sounds.map((sound) => [sound.id, toBuffer(ctx, sound)]));
  const buffer = (id: string) => buffers.get(id)!;
  const chime = bell(ctx);
  const blow = toBuffer(ctx, { samples: boom(), rate: RATE });

  // In a building the city outside is only a murmur behind the walls, and steps come back from them.
  const wall = ctx.createBiquadFilter();
  wall.type = "lowpass";
  wall.frequency.value = 18000;
  const outside = ctx.createGain();
  outside.connect(wall).connect(out);
  const here = ctx.createGain();
  here.connect(out);
  const hall = ctx.createGain();
  hall.gain.value = 0;
  const echo = ctx.createConvolver();
  echo.buffer = echoOf(ctx);
  here.connect(hall).connect(echo).connect(out);
  const soft = ctx.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 420;
  soft.connect(out);

  const player = new Player(ctx, here);
  const joints = createJoints(ctx, player, here);
  const surf = createSurf(ctx, player, outside);
  const voice = (id: string, to: AudioNode, slow = 0.5) =>
    createVoice(ctx, player, to, buffer(id), { soft: slow });
  const around = {
    birds: voice("birds", outside, 1),
    crickets: voice("crickets", outside, 1),
    frogs: voice("frogs", outside, 1),
    leaves: voice("leaves", outside, 0.8),
    fountain: voice("fountain", outside, 0.15),
    fall: voice("fall", outside, 0.15),
    shore: voice("shore", outside, 0.2),
    few: voice("few-talk", here, 0.8),
    many: voice("many-talk", here, 0.8),
    room: voice("room", soft, 0.8),
    lift: voice("lift", here, 0.12),
    motor: voice("motor", here, 0.1),
  };

  const speaking = new Map<Citizen, Voice>();
  const walked = new WeakMap<Citizen | Guide, { at: Vec3; metres: number; doing: Doing }>();
  const lifts = new Map<string, ElevatorState>();
  const doors = new Map<string, number>();
  let sinceSlow = SLOW;
  let turn = 0;
  let sinceStroke = 1;
  let wasDeep = 0;
  /** What the visitor did, and where they and the camera looked. */
  const was = { motion: "idle" as Motion, heading: 0, view: 0 };
  let last = 0;

  /** Never the same step twice, and never quite the same way. */
  function step(ground: Ground, loud: number, from: number, at: number) {
    turn = (turn + 1 + Math.floor(Math.random() * 2)) % 4;
    const which = ground === "water" ? (turn % 3) + 1 : turn + 1;
    const rate = 0.92 + Math.random() * 0.16;
    single(`step-${ground}-${which}`, loud * (0.8 + Math.random() * 0.35), from, at, rate);
  }
  function single(id: string | AudioBuffer, loud: number, from: number, at: number, rate = 1) {
    if (loud < 0.004) return;
    const pan = ctx.createStereoPanner();
    pan.pan.value = from;
    pan.connect(here);
    const own = typeof id === "string" ? buffer(id) : id;
    player.once(own, loud, at, rate, 0, pan, () => pan.disconnect());
  }

  function groundAt(game: Game, at: Vec3): Ground {
    if ((game.world.land?.water(at.x, at.z) ?? 0) > 0.1 && !game.where) return "water";
    if (game.where) return "floor";
    const roads = game.level.traffic?.roads;
    return !roads || roads.isPaved([at.x, -at.z]) ? "stone" : "grass";
  }

  /** What changes slowly: the time of day, the wind, water that is near, and how many people are around. */
  function surroundings(game: Game, ears: Listener, at: number) {
    const isIn = game.where !== null;
    outside.gain.setTargetAtTime(isIn ? 0.22 : 1, at, 0.25);
    wall.frequency.setTargetAtTime(isIn ? 520 : 18000, at, 0.2);
    hall.gain.setTargetAtTime(isIn ? 0.5 : 0.05, at, 0.25);
    if (!game.world.land) return;

    const { height } = game.clock.sun;
    const day = clamp((height + 0.06) / 0.14, 0, 1);
    const night = 1 - clamp((height + 0.16) / 0.14, 0, 1);
    // Gusts, one after another, and never at the same time.
    const wind = 0.55 + 0.3 * Math.sin(at * 0.21) + 0.15 * Math.sin(at * 0.57 + 2);
    const isGreen = groundAt(game, ears.at) === "grass" ? 1 : 0.55;
    // Most birds sing while the sun is low.
    const morning = mix(1, 0.6, clamp(height / 0.7, 0, 1));
    around.birds.put(MIX.birds * day * morning * isGreen, 0, at);
    around.crickets.put(MIX.crickets * night * isGreen, 0, at);
    around.leaves.put(MIX.leaves * wind * isGreen, 0, at);

    const lake = land.lake;
    const middle = toWorld(lake.at);
    const [dx, dz] = [ears.at.x - middle.x, ears.at.z - middle.z];
    const share = Math.hypot(dx / lake.wide, dz / lake.long);
    const toShore = Math.max(0, share - 1) * Math.min(lake.wide, lake.long);
    around.shore.put(MIX.shore * near(toShore, HALF.shore), 0, at);
    around.frogs.put(MIX.frogs * night * near(toShore, 22), 0, at);

    const people = game.crowd.people.filter(
      ({ citizen, ground }) => distance(placeOf(citizen, ground), ears.at) < 34,
    );
    const talking = people.filter(({ citizen }) => citizen.talk).length;
    const many = clamp((people.length - 7) / 8, 0, 1);
    const some = clamp((talking + people.length * 0.25) / 5, 0, 1);
    around.few.put(MIX.crowd * some * (1 - many * 0.6), 0, at);
    around.many.put(MIX.crowd * many * 0.8, 0, at);
    around.room.put(isIn ? MIX.room : 0, 0, at);
  }

  function water(ears: Listener, at: number) {
    const from = (metres: number, x: number, z: number, half: number) =>
      [near(metres, half), side(ears, vec(x, ears.at.y, z))] as const;
    const toBowl = Math.max(0, Math.hypot(ears.at.x, ears.at.z) - plaza.fountain.bowl.radius);
    const [bowl, bowlSide] = from(toBowl, 0, 0, HALF.fountain);
    around.fountain.put(MIX.fountain * bowl, bowlSide, at);
    const end = toWorld(land.fall.end);
    const toFall = Math.max(0, Math.hypot(ears.at.x - end.x, ears.at.z - end.z) - 4);
    const [fall, fallSide] = from(toFall, end.x, end.z, HALF.fall);
    around.fall.put(MIX.fall * fall, fallSide, at);
  }

  function people(game: Game, ears: Listener, at: number) {
    const all = game.crowd.people.map(({ citizen, ground }) => {
      const spot = placeOf(citizen, ground);
      return { citizen, spot, far: distance(spot, ears.at) };
    });
    const heard = all
      .filter(({ citizen, far }) => citizen.speaks && far < VOICES.reach)
      .sort((a, b) => a.far - b.far)
      .slice(0, VOICES.most);
    for (const [citizen, own] of speaking) {
      if (heard.some((one) => one.citizen === citizen)) continue;
      own.end(at);
      speaking.delete(citizen);
    }
    for (const { citizen, spot, far } of heard) {
      let own = speaking.get(citizen);
      if (!own) {
        // Everybody keeps their own voice: a small one speaks a little higher than a large one.
        const rate = 1.06 - (citizen.look.size - 0.93) * 1.1 + ((citizen.id * 0.37) % 1) * 0.06;
        const which = (citizen.id % VOICES.all) + 1;
        own = createVoice(ctx, player, here, buffer(`voice-${which}`), {
          rate,
          from: Math.random() * 3,
          soft: 0.06,
        });
        speaking.set(citizen, own);
      }
      own.put(MIX.voice * near(far, HALF.voice), side(ears, spot), at);
    }
    for (const { citizen, spot, far } of all) {
      if (far > 13) continue;
      const { size, pace } = citizen.look;
      // A small one has quicker joints than a large one.
      const mover = {
        loud: MIX.joints * near(far, HALF.step),
        side: side(ears, spot),
        tone: 1.12 - (size - 0.93) * 1.3,
      };
      if (walks(citizen, spot, citizen.doing, PACE * size, mover, at))
        steps(game, spot, MIX.others * near(far, HALF.step), mover, pace, at);
    }
    for (const guide of game.guides) {
      const { at: spot } = guide.view();
      const far = distance(spot, ears.at);
      if (far > 13) continue;
      const mover = { loud: MIX.guide * near(far, HALF.step), side: side(ears, spot), tone: 0.82 };
      if (walks(guide, spot, "walk", STRIDE, mover, at))
        steps(game, spot, MIX.others * near(far, HALF.step), mover, guide.body.speed, at);
    }
  }

  /** Whether somebody made a step since the last picture. What else their joints do is heard at once. */
  function walks(
    who: Citizen | Guide,
    spot: Vec3,
    doing: Doing,
    pace: number,
    mover: Mover,
    at: number,
  ) {
    const before = walked.get(who);
    if (!before) {
      walked.set(who, { at: spot, metres: 0, doing });
      return false;
    }
    const metres = Math.hypot(spot.x - before.at.x, spot.z - before.at.z);
    if (doing !== before.doing) begins(doing, mover, at);
    before.doing = doing;
    before.at = spot;
    // Who was put somewhere else did not walk there.
    before.metres += metres < 1 ? metres : 0;
    if (before.metres < pace) return false;
    before.metres = 0;
    return true;
  }
  function steps(game: Game, spot: Vec3, loud: number, mover: Mover, speed: number, at: number) {
    const ground = groundAt(game, spot);
    step(ground, loud, mover.side, at);
    joints.step(mover, speed, at, ground === "water" || ground === "grass");
  }
  function begins(what: Motion | Doing, mover: Mover, at: number) {
    for (const [id, after, faster] of BEGINS[what] ?? [])
      joints.does(id, mover, at + after, faster);
  }

  /** The joints of the visitor. Their steps are in `play`. */
  function visitor({ player: own, camera }: Game, seconds: number, at: number) {
    const { motion } = own;
    const { heading } = own.view();
    if (motion !== was.motion) begins(motion, { loud: MIX.own, side: 0 }, at);
    const turned = Math.abs(turnBetween(was.heading, heading));
    const looked = Math.abs(turnBetween(was.view, camera.heading));
    const isStill = motion === "idle" || motion === "sit";
    // While they walk, the legs are louder.
    const speed = seconds > 0 && isStill ? (turned + looked * 0.6) / seconds : 0;
    joints.turns(MIX.turn, Math.min(speed, 6), at);
    const isSliding = motion === "slide";
    // At the third speed the air is louder and higher than at the second one.
    const part = clamp(own.speed / SPEED.rush, 0, SPEED.flash / SPEED.rush);
    const scrapes = isSliding ? 1 : Math.abs(own.drift) * 0.85;
    joints.speeds(
      { slides: MIX.scrape * scrapes, rushes: isSliding ? 0 : MIX.rush * own.rush },
      part,
      at,
    );
    Object.assign(was, { motion, heading, view: camera.heading });
  }

  function machines(game: Game, ears: Listener, at: number) {
    game.doors.places.forEach(({ id, at: spot }, i) => {
      const open = game.doors.open(i, 1);
      const before = doors.get(id) ?? open;
      doors.set(id, open);
      if (open === before || (before > 0 && before < 1)) return;
      const loud = MIX.slides * near(distance(spot, ears.at), HALF.doors);
      single(open > before ? "slides-open" : "slides-shut", loud, side(ears, spot), at, 1.15);
    });

    let [hum, from] = [0, 0];
    for (const elevator of game.elevators) {
      const { spot, state } = elevator;
      const cabin = vec(spot.at.x, elevator.view(1).y + 1.2, spot.at.z);
      const far = distance(cabin, vec(ears.at.x, ears.at.y + 1.2, ears.at.z));
      const before = lifts.get(spot.id) ?? state;
      lifts.set(spot.id, state);
      if (far > 16) continue;
      const loud = near(far, HALF.lift);
      if (state === "moving" && loud > hum) [hum, from] = [loud, side(ears, cabin)];
      if (state === before) continue;
      if (state === "opening") {
        if (before === "moving") single(chime, MIX.chime * loud, side(ears, cabin), at);
        single("lift-opens", MIX.doors * loud, side(ears, cabin), at + 0.06);
      }
      if (state === "closing") single("lift-shuts", MIX.doors * loud, side(ears, cabin), at, 1.05);
    }
    around.lift.put(MIX.lift * hum, from, at);

    let [whirs, whirsFrom] = [0, 0];
    for (const { machine, at: spot } of game.exhibits.all) {
      if (!machine.car || distance(spot, ears.at) > 18) continue;
      const loud = ["drive", "back", "turn"].includes(machine.car.doing)
        ? near(Math.max(0, distance(spot, ears.at) - 1.5), HALF.motor)
        : 0;
      if (loud > whirs) [whirs, whirsFrom] = [loud, side(ears, spot)];
    }
    around.motor.put(MIX.motor * whirs, whirsFrom, at);
  }

  function swimming(game: Game, seconds: number, at: number) {
    const { deep, motion, grounded } = game.player;
    // From the edge into deep water, and not step by step from the shore.
    if (deep - wasDeep > 0.25 && grounded)
      single("splash", MIX.splash * clamp(deep, 0.4, 1), 0, at);
    wasDeep = deep;
    sinceStroke += seconds;
    if (motion !== "swim" || sinceStroke < 1.15) return;
    sinceStroke = 0;
    turn++;
    single(turn % 2 ? "stroke-1" : "stroke-2", MIX.water, turn % 2 ? -0.2 : 0.2, at);
  }

  return {
    follow(game: Game, at: number) {
      const seconds = last ? clamp(at - last, 0, 0.2) : 0;
      last = at;
      const ears = listenerOf(game);
      sinceSlow += seconds;
      if (sinceSlow >= SLOW) {
        sinceSlow = 0;
        surroundings(game, ears, at);
      }
      if (game.world.land) {
        water(ears, at);
        surf.follow(game, ears, at);
      }
      people(game, ears, at);
      machines(game, ears, at);
      swimming(game, seconds, at);
      visitor(game, seconds, at);
    },
    /** A step of the visitor. A landing is a strong one. Or the air behind something very fast. */
    play({ id, strength, at: spot }: Noise, game: Game, at: number) {
      if (id === "boom") {
        const ears = listenerOf(game);
        const loud = MIX.boom * strength * near(distance(spot, ears.at), HALF.boom);
        single(blow, loud, side(ears, spot), at, mix(1.18, 0.92, strength));
        return;
      }
      const ground = groundAt(game, spot);
      const loud = ground === "water" ? MIX.water : MIX.step * (ground === "grass" ? 0.7 : 1);
      const foot = turn % 2 ? -0.06 : 0.06;
      step(ground, loud * strength, foot, at);
      const mover = { loud: MIX.own, side: foot };
      if (game.player.motion === "land") joints.land(mover, 1, at);
      else joints.step(mover, game.player.speed, at, ground === "water" || ground === "grass");
    },
    dispose() {
      const now = ctx.currentTime;
      for (const one of [...Object.values(around), ...speaking.values(), joints, surf])
        one.end(now);
    },
  };
}

function placeOf({ body }: Citizen, ground: { at: Vec3; heading: number } | null): Vec3 {
  return ground ? place(body.at, ground.at, ground.heading) : body.at;
}

/** The bell of an elevator: two tones that fade. */
function bell(ctx: BaseAudioContext) {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.round(rate * 1.4), rate);
  const data = buffer.getChannelData(0);
  const tones = [
    [987.8, 1, 3.4],
    [1975.9, 0.32, 5],
    [2725, 0.16, 8],
  ] as const;
  for (let i = 0; i < data.length; i++) {
    const time = i / rate;
    const ends = Math.min(1, (data.length - i) / (rate * 0.1));
    for (const [hertz, loud, fades] of tones)
      data[i]! +=
        Math.sin(2 * Math.PI * hertz * time) * loud * Math.exp(-fades * time) * 0.6 * ends;
    data[i]! *= Math.min(1, time / 0.004);
  }
  return buffer;
}

/** What the walls of a hall give back: many small echoes that fade within half a second. */
function echoOf(ctx: BaseAudioContext) {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(2, Math.round(rate * 0.55), rate);
  for (const channel of [0, 1]) {
    const data = buffer.getChannelData(channel);
    let seed = 17 + channel * 101;
    let smooth = 0;
    for (let i = Math.round(rate * 0.008); i < data.length; i++) {
      seed = (seed * 48271) % 2147483647;
      const time = i / rate;
      // Walls swallow high tones first.
      const dull = clamp(0.75 - time * 1.1, 0.12, 1);
      smooth += ((seed / 2147483647) * 2 - 1 - smooth) * dull;
      data[i] = smooth * Math.exp(-time * 9.5) * 0.55;
    }
  }
  return buffer;
}
