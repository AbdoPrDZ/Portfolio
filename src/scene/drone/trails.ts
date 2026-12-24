import { Mesh, type Vector3 } from "three";
import { hasEffects, isCalm } from "@/scene/motion";
import { createTrail, ribbonStrips, trailSurface, type Ribbon } from "@/scene/trail";
import type { CityDrone, Drones, OwnDrone } from "@/sim/drone/drones";
import { FLIES } from "@/sim/drone/flight";
import type { Game } from "@/sim/game";
import { clamp, direction, ease, mix, type Vec3 } from "@/sim/space";
import { HUBS } from "./shapes";

// The light that stays behind the drones: blue from their propellers, and orange with the turbo.

/** The city sees them from far below, so theirs are wide. They remember nothing: their way is known. */
const CITY = {
  places: 12,
  wide: 0.13,
  bright: 0.95,
  usual: 0.34,
  long: 5,
  longer: 17,
  aside: 0.36,
};
/** A drone of the city uses less than this of its turbo for a moment, and is still blue. */
const ORANGE = { from: 0.15, to: 0.7 };

/** The trails of all drones that work in the city, in one draw call. */
export function createCityTrails(all: CityDrone[]) {
  const { places } = CITY;
  const lanes = all.flatMap((drone) => [-1, 1].map((side) => ({ drone, side })));
  const { shape, all: parts } = ribbonStrips(lanes.length, places);
  const material = trailSurface(0);
  const mesh = new Mesh(shape, material);
  mesh.name = "city-trails";
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  (material.uniforms.uShines as { value: number }).value = 1;

  return {
    mesh,
    frame(drones: Drones, between: number) {
      // Who asked for less movement sees them hang in the air.
      mesh.visible = !drones.calm && hasEffects();
      if (!mesh.visible) return;
      for (const [n, { drone, side }] of lanes.entries()) {
        const { metres, rush } = drones.pose(drone, between);
        const long = mix(CITY.long, CITY.longer, rush);
        const bright = CITY.bright * mix(CITY.usual, 1, rush);
        const hot = clamp((rush - ORANGE.from) / (ORANGE.to - ORANGE.from), 0, 1);
        const line = Array.from({ length: places + 1 }, (_, i) =>
          drone.way.at(metres - (i / (places - 1)) * long),
        );
        for (let i = 0; i < places; i++) {
          const [here, next] = [line[i]!, line[i + 1]!];
          const [x, y, z] = [here.x - next.x, here.y - next.y, here.z - next.z];
          const size = Math.hypot(x, y, z) || 1;
          const far = Math.hypot(x, z) || 1;
          const [left, back] = [side * CITY.aside, -0.4];
          for (const edge of [0, 1]) {
            const corner = (n * places + i) * 2 + edge;
            parts.position.setXYZ(
              corner,
              here.x + (z / far) * left + (x / far) * back,
              here.y,
              here.z - (x / far) * left + (z / far) * back,
            );
            parts.goes.setXYZ(corner, x / size, y / size, z / size);
            parts.lane.setXYZW(corner, edge ? 1 : -1, CITY.wide, i / (places - 1), bright);
            parts.kind.setXYZW(corner, 0, metres - (i / (places - 1)) * long, 0, hot);
          }
        }
      }
      for (const attribute of Object.values(parts)) attribute.needsUpdate = true;
    },
    dispose() {
      shape.dispose();
      material.dispose();
    },
  };
}

/** Each begins at a place of the drone, in metres from its middle: to the left, up, and to the front. */
type Start = Ribbon & { at: [side: number, up: number, along: number] };
const RIBBONS: Start[] = [
  ...HUBS.map(({ x, y, z }): Start => {
    const at: Start["at"] = [x * 1.55, y, z * 1.1 - 0.1];
    return { at, wide: 0.045, bright: 0.9, long: z > 0 ? 4 : 5.4 };
  }),
  { at: [0, 0.02, -0.3], wide: 0.06, bright: 0.8, long: 4.6, red: 1 },
];
/** Metres per second at which it begins, and what is there at the fast speed. The rest comes with the turbo. */
const FROM = 11;
const FAST = 0.55;
/** So high over the ground, in metres, its light no longer reaches it. */
const REACHES = 7;

/** The trail of the drone that the visitor flies, also on its way home. */
export function createOwnTrail() {
  const trail = createTrail(RIBBONS, { wide: 0.9, long: 6, lines: 0.42 }, 0.4);
  let [shines, hot] = [0, 0];
  let last: OwnDrone | null = null;
  return {
    ...trail,
    frame(game: Game, drones: Drones, seconds: number) {
      const one = drones.mine ?? drones.own.find(({ goes }) => goes) ?? null;
      if (one !== last) shines = hot = 0;
      last = one;
      if (!one || shines + (one.flight.speed - FROM) < 0) {
        shines = hot = 0;
        trail.frame(
          NOWHERE,
          0,
          () => {},
          () => 0,
        );
        return;
      }
      const { flight } = one;
      const fast = clamp((flight.speed - FROM) / (FLIES.ahead[1] - FROM), 0, 1);
      const goal = mix(fast * FAST, 1, flight.rush);
      shines = mix(shines, goal, ease(goal > shines ? 8 : 4, seconds));
      hot = mix(hot, flight.rush, ease(8, seconds));
      const { at, heading, pitch, roll } = flight.view(game.between);
      const [ahead, left] = [direction(heading), direction(heading + Math.PI / 2)];
      const ground = (x: number, z: number) => drones.air.floor(x, z);
      const high = at.y - ground(at.x, at.z);
      trail.frame(
        at,
        shines,
        (i, to: Vector3) => {
          const [side, up, along] = RIBBONS[i]!.at;
          to.set(
            at.x + left.x * side + ahead.x * along,
            at.y + up + along * Math.sin(pitch) - side * Math.sin(roll),
            at.z + left.z * side + ahead.z * along,
          );
        },
        ground,
        {
          hot,
          stretch: 1 + hot * 0.8,
          floor: clamp(1 - high / REACHES, 0, 1) * (isCalm() ? 0 : 1),
        },
      );
    },
  };
}
const NOWHERE: Vec3 = { x: 0, y: 0, z: 0 };
