import { Quaternion, Vector3, type Object3D } from "three";
import { PEOPLE } from "@/sim/people";
import type { Motion } from "@/sim/player/player";
import { clamp, direction, ease, mix, turnBetween, type Vec3 } from "@/sim/space";
import { finder, reach, turnBy, type Memory } from "./bones";

// A clip knows nothing about the city. This adds what the visitor feels: they lean into a start and a turn, brake with
// their weight behind them, look where the camera looks, give way in the knees when they land, and their feet follow the
// slope. It only looks different: nothing here changes where they are or how fast.

/** Radians for each metre per second by which the body is ahead of itself, and the most of it. */
const LEAN = {
  ahead: 0.042,
  side: 0.036,
  most: 0.26,
  back: 0.17,
  sideways: 0.2,
  lags: 5,
  soft: 13,
};
/** How the lean is shared: the whole figure from its feet, and two parts of the back. The head stays upright. */
const SHARE = { root: 0.45, low: 0.3, high: 0.25, head: 0.7 };
/** How far the head turns, and the chest with it, while they stand or sit and while they go. */
const LOOK = { stands: 1.15, goes: 0.5, up: 0.45, soft: 5, chest: 0.24, neck: 0.3, head: 0.46 };
/** Who has nothing to do looks around: after so many seconds, for so long each time, and so far. */
const AROUND = { after: 3.5, least: 1.8, more: 3, wide: 0.55 };
/** Metres that the knees give for each metre per second of a fall, and how quickly they come up again. */
const DIP = { by: 0.024, most: 0.2, soft: 11 };
/** A steeper ground than this is an edge and no slope. */
const SLOPE = { least: 0.75, soft: 11, most: 0.34 };

/** What the visitor does, as far as it changes how they hold themselves. */
export type Doing = {
  motion: Motion;
  heading: number;
  velocity: Vec3;
  /** The direction of the camera, and how far it looks down. */
  view: { heading: number; tilt: number };
  /** Where the ground under them faces. Null when they do not stand on it. */
  ground: Vec3 | null;
  /** They came down with this speed in this picture, in metres per second. */
  landed: number;
  isCalm: boolean;
};

const STANDS: Motion[] = ["idle", "land", "sit"];
const GOES: Motion[] = ["walk", "run"];
const LEANS: Motion[] = ["idle", "land", "walk", "run", "slide", "jump", "leap", "flip", "fall"];
const FEET: Motion[] = ["idle", "land", "walk", "run", "interact", "fly"];

const UP = new Vector3(0, 1, 0);
const [by, more] = [new Quaternion(), new Quaternion()];
const [ahead, across, foot, knee, facing] = Array.from({ length: 5 }, () => new Vector3()) as [
  Vector3,
  Vector3,
  Vector3,
  Vector3,
  Vector3,
];

/** Where they look when the camera looks to `turn`, seen from the front of their body. */
export function glance(turn: number, most: number) {
  // Who is looked at from the front looks back.
  const isMet = Math.abs(turn) > 1.95;
  return clamp(isMet ? turnBetween(Math.PI, turn) : turn, -most, most);
}

export function createManner(figure: Object3D, memory: Memory) {
  const find = finder(figure);
  const [hips, low, high, chest, neck, head] = [
    find("hips"),
    find("spine001"),
    find("spine002"),
    find("spine003"),
    find("neck"),
    find("head"),
  ];
  const legs = (["L", "R"] as const).map((side) => ({
    thigh: find(`thigh${side}`),
    shin: find(`shin${side}`),
    foot: find(`foot${side}`),
  }));
  /** The speed that the body still remembers. */
  const lag = { x: 0, z: 0 };
  const lean = { ahead: 0, side: 0 };
  const look = { turn: 0, tilt: 0 };
  const around = { since: 0, until: 0, turn: 0, tilt: 0, heading: 0, view: 0 };
  const slope = new Vector3(0, 1, 0);
  /** How far the knees give, and how fast that changes. */
  const dip = { by: 0, speed: 0 };

  function leaning({ motion, heading, velocity, isCalm }: Doing, seconds: number) {
    const slow = ease(LEAN.lags, seconds);
    lag.x += (velocity.x - lag.x) * slow;
    lag.z += (velocity.z - lag.z) * slow;
    const does = LEANS.includes(motion) && !isCalm;
    const [x, z] = [velocity.x - lag.x, velocity.z - lag.z];
    const [front, side] = [direction(heading), direction(heading - Math.PI / 2)];
    const goes = (x * front.x + z * front.z) * LEAN.ahead;
    const turns = (x * side.x + z * side.z) * LEAN.side;
    const follows = ease(LEAN.soft, seconds);
    lean.ahead += (does ? clamp(goes, -LEAN.back, LEAN.most) - lean.ahead : -lean.ahead) * follows;
    lean.side +=
      (does ? clamp(turns, -LEAN.sideways, LEAN.sideways) - lean.side : -lean.side) * follows;
  }

  function looking({ motion, heading, view, isCalm }: Doing, seconds: number) {
    const [stands, goes] = [STANDS.includes(motion), GOES.includes(motion)];
    const turn = turnBetween(heading, view.heading);
    const hasMoved = Math.abs(turnBetween(around.view, view.heading)) > 0.004;
    around.view = view.heading;
    around.since = stands && !hasMoved ? around.since + seconds : 0;
    if (around.since < AROUND.after) around.until = around.turn = around.tilt = 0;
    else if (around.since > around.until) {
      // Straight ahead now and then, so it never looks like searching.
      const wide = Math.random() < 0.35 ? 0 : (Math.random() * 2 - 1) * AROUND.wide;
      around.turn = wide;
      around.tilt = (Math.random() - 0.35) * 0.16;
      around.until = around.since + AROUND.least + Math.random() * AROUND.more;
    }
    const looks = (stands || goes) && !isCalm;
    const most = stands ? LOOK.stands : LOOK.goes;
    const wanted = looks ? clamp(glance(turn, most) + around.turn, -most, most) : 0;
    // From behind the camera always looks down a little: that is not where they look.
    const tilt = looks ? clamp((view.tilt - 0.2) * 0.6 + around.tilt, -LOOK.up, LOOK.up) : 0;
    const follows = ease(LOOK.soft, seconds);
    look.turn = mix(look.turn, wanted, follows);
    look.tilt = mix(look.tilt, tilt, follows);
  }

  function giving({ motion, landed, isCalm }: Doing, seconds: number) {
    // The clip of a landing bends the knees by itself.
    const hard = motion === "land" ? 0.3 : 1;
    // Water carries them, so there the knees have nothing to do.
    if (landed > 2 && FEET.includes(motion) && !isCalm)
      dip.speed += Math.min(landed * DIP.by, DIP.most) * hard * DIP.soft * Math.E;
    // A spring that comes back without swinging, in small steps: a slow picture must not make it jump.
    for (let left = Math.min(seconds, 0.1); left > 0; left -= 0.008) {
      const step = Math.min(left, 0.008);
      dip.speed += (-DIP.soft * DIP.soft * dip.by - 2 * DIP.soft * dip.speed) * step;
      dip.by += dip.speed * step;
    }
  }

  /** The feet go up and down with the ground, and the hips as far as the lower foot needs it. */
  function footing(place: Object3D, seconds: number, { motion, ground, isCalm }: Doing) {
    const is = ground && ground.y > SLOPE.least && FEET.includes(motion) && !isCalm;
    slope.lerp(is ? foot.set(ground.x, ground.y, ground.z) : UP, ease(SLOPE.soft, seconds));
    slope.normalize();
    if (slope.y > 0.9995 && Math.abs(dip.by) < 0.002) return;

    const middle = place.getWorldPosition(facing).clone();
    const feet = legs.map((leg) => {
      const at = leg.foot.getWorldPosition(new Vector3());
      const [x, z] = [at.x - middle.x, at.z - middle.z];
      const rise = clamp(-(slope.x * x + slope.z * z) / slope.y, -SLOPE.most, SLOPE.most);
      // Which way the knee looks: as the clip bends it, and never backwards.
      leg.thigh.getWorldPosition(foot);
      leg.shin.getWorldPosition(knee);
      const bends = knee.clone().multiplyScalar(2).sub(foot).sub(at).addScaledVector(ahead, 0.12);
      const faces = leg.foot.getWorldQuaternion(new Quaternion());
      return { at, rise, bends: bends.normalize(), faces };
    });
    const sinks =
      Math.max(0, dip.by) * PEOPLE + Math.max(0, ...feet.map(({ rise }) => -rise)) * 0.8;
    memory.keep(hips);
    hips.position.copy(
      hips.parent!.worldToLocal(hips.getWorldPosition(foot).addScaledVector(UP, -sinks)),
    );
    hips.updateWorldMatrix(false, true);
    by.setFromUnitVectors(UP, slope);
    for (const [i, { thigh, shin, foot: end }] of legs.entries()) {
      const { at, rise, bends, faces } = feet[i]!;
      for (const bone of [thigh, shin, end]) memory.keep(bone);
      reach(thigh, shin, end, at.addScaledVector(UP, rise), bends);
      end.getWorldQuaternion(more).invert();
      turnBy(end, faces.premultiply(by).multiply(more));
    }
  }

  function turn(bone: Object3D, axis: Vector3, angle: number, side = 0) {
    memory.keep(bone);
    by.setFromAxisAngle(axis, angle);
    if (side) by.premultiply(more.setFromAxisAngle(ahead, side));
    turnBy(bone, by);
  }

  return {
    /** For tests and for whoever wants to hear the joints. */
    lean,
    look,
    dip,
    /** After the clip. */
    frame(place: Object3D, doing: Doing, seconds: number) {
      leaning(doing, seconds);
      looking(doing, seconds);
      giving(doing, seconds);
      figure.rotation.set(lean.ahead * SHARE.root, 0, lean.side * SHARE.root);
      place.updateWorldMatrix(true, true);
      const front = direction(doing.heading);
      ahead.set(front.x, 0, front.z);
      across.set(front.z, 0, -front.x);
      footing(place, seconds, doing);

      const leans = Math.abs(lean.ahead) + Math.abs(lean.side) > 0.003;
      if (leans) {
        turn(low, across, lean.ahead * SHARE.low, lean.side * SHARE.low);
        turn(high, across, lean.ahead * SHARE.high, lean.side * SHARE.high);
      }
      if (leans || Math.abs(look.turn) + Math.abs(look.tilt) > 0.003) {
        turn(chest, UP, look.turn * LOOK.chest);
        turn(neck, UP, look.turn * LOOK.neck);
        // The head goes up and down around the axis from ear to ear, wherever it looks.
        across.applyAxisAngle(UP, look.turn);
        const level = lean.ahead * SHARE.head;
        turn(neck, across, look.tilt * 0.4 - level * 0.4, -lean.side * SHARE.head * 0.4);
        turn(head, UP, look.turn * LOOK.head);
        turn(head, across, look.tilt * 0.6 - level * 0.6, -lean.side * SHARE.head * 0.6);
      }
    },
  };
}
