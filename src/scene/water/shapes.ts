import { BufferGeometry, Float32BufferAttribute } from "three";
import { scatter } from "@/city/kit/flat";
import { shoreline } from "@/city/kit/coast";
import { WASH } from "@/city/kit/waves";
import { acrossLake, coast, heightAt, net, streamLevel } from "@/city/kit/terrain";
import { land } from "@/city/data/land";
import { plaza } from "@/city/data/plaza";
import { clamp } from "@/sim/space";

// The shapes of all water. What its points say is explained in `surface.ts`.

const GRAVITY = 9.8;
const { lake, fall, sea } = land;
const { fountain } = plaza;

type Lists = Record<string, { size: number; values: number[] }>;

function geometryOf(lists: Lists, index?: number[]) {
  const geometry = new BufferGeometry();
  for (const [name, { size, values }] of Object.entries(lists)) {
    geometry.setAttribute(name, new Float32BufferAttribute(values, size));
  }
  if (index) geometry.setIndex(index);
  return geometry;
}

/** A flat water with its points. */
function flat() {
  const [position, water, flow, index]: number[][] = [[], [], [], []];
  return {
    index: index!,
    /** Where it is in the 3D world, what the program must know of it, and where it goes. */
    point(at: [number, number, number], says: [number, number, number, number], goes = [0, 0]) {
      position!.push(...at);
      water!.push(...says);
      flow!.push(...goes);
      return position!.length / 3 - 1;
    },
    done: () =>
      geometryOf(
        {
          position: { size: 3, values: position! },
          water: { size: 4, values: water! },
          flow: { size: 2, values: flow! },
        },
        index,
      ),
  };
}

/** The lake and the stream over the fall. They use the cells of the ground, so they end exactly at the shore. */
export function lakeGeometry() {
  const made = flat();
  const { xs, ys, high } = net;
  const lay = (
    level: number,
    isHere: (x: number, y: number) => boolean,
    foam: (x: number, y: number) => number,
    flow: [number, number],
  ) => {
    const known = new Map<number, number>();
    const pointOf = (i: number, j: number) => {
      const id = i * ys.length + j;
      const [x, y] = [xs[i]!, ys[j]!];
      const found =
        known.get(id) ?? made.point([x, level, -y], [level - high(i, j), foam(x, y), 1, 0], flow);
      known.set(id, found);
      return found;
    };
    for (let j = 0; j < ys.length - 1; j++) {
      for (let i = 0; i < xs.length - 1; i++) {
        if (!isHere((xs[i]! + xs[i + 1]!) / 2, (ys[j]! + ys[j + 1]!) / 2)) continue;
        const corners = [high(i, j), high(i + 1, j), high(i + 1, j + 1), high(i, j + 1)];
        if (Math.min(...corners) >= level) continue;
        const [sw, se, ne, nw] = [
          pointOf(i, j),
          pointOf(i + 1, j),
          pointOf(i + 1, j + 1),
          pointOf(i, j + 1),
        ] as const;
        made.index.push(sw, se, ne, sw, ne, nw);
      }
    }
  };
  lay(
    lake.level,
    (x, y) =>
      acrossLake([x, y]) < 1.2 ||
      (Math.abs(x - fall.lip[0]) < 9 && y < fall.lip[1] && y > lake.at[1]),
    (x, y) => {
      const away = Math.hypot((x - fall.end[0]) * 0.8, y - fall.end[1]);
      return clamp(1.15 - away / 9, 0, 1);
    },
    // The water goes slowly from the fall to the other shore.
    [0, 0.12],
  );
  lay(
    streamLevel,
    (x, y) => Math.abs(x - fall.lip[0]) < fall.wide && y > fall.lip[1] && y < fall.spring[1] + 6,
    (_, y) => clamp(0.75 - (y - fall.lip[1]) / 9, 0.18, 0.75),
    [0, 1.5],
  );
  return made.done();
}

/** Where the sea has rows of points, in metres from the shore: close to each other where its waves break. */
const ROWS = [
  ...[-7, -5.5, -4, -3, -2, -1],
  ...Array.from({ length: 36 }, (_, i) => i),
  ...[
    37, 39, 41, 43, 45, 47.5, 50, 53, 56, 60, 64, 69, 74, 80, 86, 93, 101, 110, 120, 132, 145, 159,
  ],
];
/** Behind the last of them it is flat, and the large cells of the coast go on. */
const FLAT = -640;

/**
 * The sea: a net that follows the shore for its waves, and large flat cells as far as anybody can see. The points of the
 * net know in `flow` how many metres they are from the shore.
 */
export function seaGeometry() {
  const made = flat();
  const wide = coast.xs.filter((x) => coast.isInStrip([x, -1]));
  const [west, east] = [wide[0]!, coast.xs[coast.xs.indexOf(wide.at(-1)!) + 1]!];
  const columns = net.xs.filter((x) => x >= west && x <= east);
  const near = columns.map((x) =>
    [...ROWS, shoreline(x) - FLAT].map((out) => {
      const y = shoreline(x) - out;
      return made.point([x, sea.level, -y], [sea.level - heightAt([x, y]), 0, 0, 0], [out, 1]);
    }),
  );
  for (let i = 0; i + 1 < near.length; i++)
    for (let j = 0; j < ROWS.length; j++) {
      const [nw, sw, se, ne] = [
        near[i]![j]!,
        near[i]![j + 1]!,
        near[i + 1]![j + 1]!,
        near[i + 1]![j]!,
      ];
      made.index.push(sw, se, ne, sw, ne, nw);
    }
  const lay = (
    xs: number[],
    ys: number[],
    high: (i: number, j: number) => number,
    isHere: (at: [number, number]) => boolean,
  ) => {
    const known = new Map<number, number>();
    const pointOf = (i: number, j: number) => {
      const id = i * ys.length + j;
      const found =
        known.get(id) ??
        made.point(
          [xs[i]!, sea.level, -ys[j]!],
          [sea.level - high(i, j), 0, 0, 0],
          // Nobody comes there, so how deep it is says how far the shore is.
          [(sea.level - high(i, j)) * 15.6, 0],
        );
      known.set(id, found);
      return found;
    };
    for (let j = 0; j < ys.length - 1; j++) {
      for (let i = 0; i < xs.length - 1; i++) {
        if (!isHere([xs[i]!, ys[j]!])) continue;
        const corners = [high(i, j), high(i + 1, j), high(i + 1, j + 1), high(i, j + 1)];
        if (Math.min(...corners) >= sea.level + WASH) continue;
        const [sw, se, ne, nw] = [
          pointOf(i, j),
          pointOf(i + 1, j),
          pointOf(i + 1, j + 1),
          pointOf(i, j + 1),
        ] as const;
        made.index.push(sw, se, ne, sw, ne, nw);
      }
    }
  };
  const isNear = (at: [number, number]) => coast.isInStrip(at) && at[1] >= FLAT;
  const highs = coast.ys.map((y) => coast.xs.map((x) => heightAt([x, y])));
  lay(
    coast.xs,
    coast.ys,
    (i, j) => highs[j]![i]!,
    (at) => !isNear(at),
  );
  return made.done();
}

/** The two waters of the fountain. */
export function poolGeometry() {
  const made = flat();
  const round = 56;
  const ring = (radii: number[], level: number, foam: (r: number) => number) => {
    const rows = radii.map((r) =>
      Array.from({ length: round + 1 }, (_, i) => {
        const angle = (i / round) * Math.PI * 2;
        return made.point([Math.cos(angle) * r, level, Math.sin(angle) * r], [0.85, foam(r), 0, 1]);
      }),
    );
    for (let row = 1; row < rows.length; row++) {
      for (let i = 0; i < round; i++) {
        const [a, b, c, d] = [
          rows[row - 1]![i]!,
          rows[row]![i]!,
          rows[row]![i + 1]!,
          rows[row - 1]![i + 1]!,
        ];
        made.index.push(a, d, c, a, c, b);
      }
    }
  };
  const { radius, wall, level, bowl } = fountain;
  const lands = bowl.radius + 0.35;
  ring(
    [bowl.foot, lands - 0.5, lands, lands + 0.7, lands + 1.6, radius - 1.2, radius - wall],
    level,
    (r) => clamp(0.95 - Math.abs(r - lands) * 0.62, 0.05, 0.9),
  );
  ring(
    [0, bowl.radius * 0.45, bowl.radius * 0.8, bowl.radius - 0.02],
    bowl.level,
    (r) => 0.12 + (r / bowl.radius) * 0.3,
  );
  return made.done();
}

/** Water in the air: sheets and jets. */
function flying() {
  const [position, fallen, band, index]: number[][] = [[], [], [], []];
  const point = (at: number[], says: number[], of = [0, 0, 0, 0]) => {
    position!.push(...at);
    fallen!.push(...says);
    band!.push(...of);
    return position!.length / 3 - 1;
  };
  const quad = (a: number, b: number, c: number, d: number) => index!.push(a, b, c, a, c, d);
  return {
    /** A sheet of `columns` streams beside each other. Each says where it is after some seconds. */
    sheet(
      columns: number,
      rows: number,
      seconds: number,
      glow: number,
      stream: (part: number) => { across: number; at: (when: number) => [number, number, number] },
    ) {
      const points = Array.from({ length: columns + 1 }, (_, i) => {
        const { across, at } = stream(i / columns);
        return Array.from({ length: rows + 1 }, (_, row) => {
          const when = (row / rows) * seconds;
          return point(at(when), [across, when, seconds, glow]);
        });
      });
      for (let i = 0; i < columns; i++) {
        for (let row = 0; row < rows; row++) {
          quad(
            points[i]![row]!,
            points[i + 1]![row]!,
            points[i + 1]![row + 1]!,
            points[i]![row + 1]!,
          );
        }
      }
    },
    /** A jet from a place with a speed, until it is as deep as `level`. */
    jet(
      from: [number, number, number],
      speed: [number, number, number],
      level: number,
      seed: number,
    ) {
      const steps = 14;
      const seconds =
        (speed[1] + Math.sqrt(speed[1] ** 2 + 2 * GRAVITY * (from[1] - level))) / GRAVITY;
      let last: [number, number] | null = null;
      for (let i = 0; i <= steps; i++) {
        const when = (i / steps) * seconds;
        const at = from.map((one, axis) => one + speed[axis]! * when) as [number, number, number];
        at[1] -= (GRAVITY / 2) * when * when;
        const goes = [speed[0], speed[1] - GRAVITY * when, speed[2]];
        const wide = 0.055 + 0.11 * (i / steps) ** 1.3;
        const pair = [-1, 1].map((side) =>
          point(at, [seed + side * 0.35, when, seconds, 1], [...goes, side * wide]),
        ) as [number, number];
        if (last) quad(last[0], last[1], pair[1], pair[0]);
        last = pair;
      }
    },
    done: () =>
      geometryOf(
        {
          position: { size: 3, values: position! },
          fall: { size: 4, values: fallen! },
          band: { size: 4, values: band! },
        },
        index,
      ),
  };
}

/** The waterfall: two sheets, one before the other, so it has depth. */
export function fallGeometry() {
  const made = flying();
  const seconds = Math.sqrt((2 * (fall.high + 0.3)) / GRAVITY);
  const speed = (fall.lip[1] - fall.end[1]) / seconds;
  for (const [layer, faster] of [1, 1.22].entries()) {
    const random = scatter(41 + layer);
    const columns = 16;
    const uneven = Array.from({ length: columns + 1 }, () => random());
    made.sheet(columns, 16, seconds, 0, (part) => {
      const own = uneven[Math.round(part * columns)]!;
      const side = (part - 0.5) * fall.wide * (layer ? 0.86 : 1);
      return {
        across: side + layer * 13,
        at: (when) => [
          // A little narrower on the way down.
          fall.lip[0] + side * (1 - 0.05 * when),
          streamLevel - (GRAVITY / 2) * when * when + (own - 0.5) * 0.1,
          -(fall.lip[1] + 0.35 - speed * faster * (0.92 + own * 0.16) * when),
        ],
      };
    });
  }
  return made.done();
}

/** What flies in the fountain: the curtain around the bowl, and two rings of jets. */
export function fountainGeometry() {
  const made = flying();
  const { bowl, level, radius, wall, jets } = fountain;
  const seconds = Math.sqrt((2 * (bowl.level - level)) / GRAVITY);
  made.sheet(72, 6, seconds, 1, (part) => {
    const angle = part * Math.PI * 2;
    return {
      // There and back, so that its two ends fit together.
      across: Math.abs(part - 0.5) * 2 * Math.PI * bowl.radius,
      at: (when) => {
        const r = bowl.radius + 0.01 + 0.62 * when;
        return [
          Math.cos(angle) * r,
          bowl.level + 0.015 - (GRAVITY / 2) * when * when,
          Math.sin(angle) * r,
        ];
      },
    };
  });
  const ring = (
    count: number,
    shift: number,
    from: number,
    to: number,
    start: number,
    high: number,
  ) => {
    const up = Math.sqrt(2 * GRAVITY * high);
    const long = (up + Math.sqrt(up ** 2 + 2 * GRAVITY * (start - level))) / GRAVITY;
    for (let i = 0; i < count; i++) {
      const angle = ((i + shift) / count) * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const speed = (to - from) / long;
      made.jet([c * from, start, s * from], [c * speed, up, s * speed], level, i * 1.7 + from);
    }
  };
  // From the wall to the bowl, and between them from the bowl to the wall.
  ring(jets.outer, 0, radius - wall - 0.35, bowl.radius + 0.9, level, 2.5);
  ring(jets.inner, 0.5, bowl.radius - 0.7, radius - wall - 1.3, bowl.level, 1.9);
  return made.done();
}

type Drop = {
  at: [number, number, number];
  flight: [number, number, number];
  seconds: number;
  size: number;
  thick: number;
};

function drops(all: Drop[], seed: number) {
  const random = scatter(seed);
  return geometryOf({
    position: { size: 3, values: all.flatMap(({ at }) => at) },
    flight: { size: 3, values: all.flatMap(({ flight }) => flight) },
    drop: {
      size: 4,
      values: all.flatMap(({ seconds, size, thick }) => [seconds, random() * 9, size, thick]),
    },
  });
}

/** Mist at the foot of the fall, and drops that jump up from the lake. */
export function fallSpray() {
  const random = scatter(53);
  const spread = (by: number) => (random() - 0.5) * by;
  const foot = (): [number, number, number] => [
    fall.end[0] + spread(fall.wide),
    lake.level,
    -(fall.end[1] + spread(1.6)),
  ];
  const mist = Array.from({ length: 46 }, (): Drop => ({
    at: foot(),
    flight: [spread(1.6), 0.7 + random() * 1.3, random() * 1.5],
    seconds: 3 + random() * 3.5,
    size: 2.6 + random() * 3.4,
    thick: 0.13 + random() * 0.12,
  }));
  const jumping = Array.from({ length: 130 }, (): Drop => {
    const up = 1.6 + random() * 3.2;
    return {
      at: foot(),
      flight: [spread(3.4), up, 0.6 + random() * 2.2],
      seconds: (2 * up) / GRAVITY,
      size: 0.09 + random() * 0.14,
      thick: 0.75,
    };
  });
  return drops([...mist, ...jumping], 59);
}

/** Drops where the jets and the curtain of the fountain meet the water. */
export function fountainSpray() {
  const random = scatter(61);
  const { bowl, level, radius, wall } = fountain;
  const rings = [bowl.radius + 0.35, bowl.radius + 0.9, radius - wall - 1.3];
  const all = Array.from({ length: 150 }, (_, i): Drop => {
    const angle = random() * Math.PI * 2;
    const r = rings[i % rings.length]! + (random() - 0.5) * 0.3;
    const up = 0.7 + random() * 1.3;
    const isMist = i % 7 === 0;
    return {
      at: [Math.cos(angle) * r, level, Math.sin(angle) * r],
      flight: [(random() - 0.5) * 0.9, isMist ? 0.35 : up, (random() - 0.5) * 0.9],
      seconds: isMist ? 1.6 + random() : (2 * up) / GRAVITY,
      size: isMist ? 0.8 + random() * 0.7 : 0.04 + random() * 0.05,
      thick: isMist ? 0.1 : 0.7,
    };
  });
  return drops(all, 67);
}
