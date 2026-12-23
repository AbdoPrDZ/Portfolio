import {
  BufferGeometry,
  Float32BufferAttribute,
  Uint16BufferAttribute,
  Uint8BufferAttribute,
  Vector3,
} from "three";
import { scatter } from "@/city/kit/flat";
import { barkCell, twigCell, whiteCell, type Bark, type Cell, type Twig } from "./atlas";

// Trees, bushes and hedges out of photos of twigs. A tree grows here as a real one does: a trunk, branches from it,
// and at the end of each branch a cloud of twigs. The light falls on a cloud as on a ball, so the crown is soft and
// not a heap of cards. Each plant has versions for near, for the middle and for far away, and one that only throws
// the shadow: there, few large twigs look the same as many small ones.

export const VERSIONS = ["near", "middle", "far", "shade"] as const;
export type Version = (typeof VERSIONS)[number];

type Vec = readonly [number, number, number];
type Random = () => number;
/** How bright something is by its place: deep in a crown it is dark. */
type Shade = number;

const v = (from: Vec) => new Vector3(...from);
const mix = (a: number, b: number, part: number) => a + (b - a) * part;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Collects triangles, with the light and the picture of each point. */
function createBuilder() {
  const [places, normals, pictures, colours, order]: number[][] = [[], [], [], [], []];
  return {
    /** A net of points: each row has the same number of them. */
    net(rows: { at: Vector3; normal: Vector3; uv: [number, number]; shade: Shade }[][]) {
      const first = places!.length / 3;
      const wide = rows[0]!.length;
      for (const { at, normal, uv, shade } of rows.flat()) {
        places!.push(at.x, at.y, at.z);
        normals!.push(normal.x, normal.y, normal.z);
        pictures!.push(...uv);
        colours!.push(...Array<number>(3).fill(Math.round(clamp(shade) * 255)), 255);
      }
      for (let j = 0; j < rows.length - 1; j++) {
        for (let i = 0; i < wide - 1; i++) {
          const a = first + j * wide + i;
          order!.push(a, a + 1, a + wide, a + 1, a + wide + 1, a + wide);
        }
      }
    },
    done() {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(places!, 3));
      geometry.setAttribute("normal", new Float32BufferAttribute(normals!, 3));
      geometry.setAttribute("uv", new Float32BufferAttribute(pictures!, 2));
      geometry.setAttribute("color", new Uint8BufferAttribute(colours!, 4, true));
      geometry.setIndex(new Uint16BufferAttribute(order!, 1));
      return geometry;
    },
  };
}
type Builder = ReturnType<typeof createBuilder>;

/** A piece of wood through some points, thinner and thinner. */
function wood(
  builder: Builder,
  points: { at: Vec; thick: number }[],
  { sides, bark, shade = 1 }: { sides: number; bark: Bark; shade?: Shade },
) {
  const cell = barkCell(bark);
  let along = 0;
  const around = points[0]!.thick * Math.PI;
  const rows = points.map(({ at, thick }, k) => {
    const [before, after] = [
      points[Math.max(0, k - 1)]!,
      points[Math.min(points.length - 1, k + 1)]!,
    ];
    const direction = v(after.at).sub(v(before.at)).normalize();
    const side = new Vector3(0, 0, 1).cross(direction).normalize();
    const front = direction.clone().cross(side);
    if (k) along += v(at).distanceTo(v(before.at));
    // The picture ends somewhere, and goes back from there: so there is no edge.
    const up = (along / Math.max(around, 0.5)) % 2;
    return Array.from({ length: sides + 1 }, (_, i) => {
      const turn = (i / sides) * Math.PI * 2;
      const normal = side
        .clone()
        .multiplyScalar(Math.cos(turn))
        .addScaledVector(front, Math.sin(turn));
      // The same on the way around: it goes there and back, and its two ends meet.
      const u = 1 - Math.abs(1 - (i / sides) * 2);
      return {
        at: v(at).addScaledVector(normal, thick / 2),
        normal,
        uv: [cell.u + u * cell.wide, cell.v + (up > 1 ? 2 - up : up) * cell.high] as [
          number,
          number,
        ],
        shade,
      };
    });
  });
  builder.net(rows);
}

type Card = {
  /** The foot of the twig, where it points, and which way its flat side looks. */
  at: Vector3;
  to: Vector3;
  side: Vector3;
  long: number;
  wide: number;
  cell: Cell;
  /** Where the light comes from for it: away from the middle of its cloud. */
  normal: Vector3;
  shade: [foot: Shade, tip: Shade];
  /** How far its edges are bent, as a part of its width. Without it, it is flat and has half of the triangles. */
  bend?: number;
};

/** One twig: a picture on a surface that is folded along its stem. */
function twig(builder: Builder, { at, to, side, long, wide, cell, normal, shade, bend }: Card) {
  const across = to.clone().cross(side).normalize();
  const row = (part: number) =>
    (bend ? [-1, 0, 1] : [-1, 1]).map((x) => ({
      at: at
        .clone()
        .addScaledVector(to, part * long)
        .addScaledVector(across, (x * wide) / 2)
        .addScaledVector(side, bend && x ? bend * wide : 0),
      normal,
      uv: [cell.u + ((x + 1) / 2) * cell.wide, cell.v + part * cell.high] as [number, number],
      shade: mix(shade[0], shade[1], part),
    }));
  builder.net([row(0), row(1)]);
}

/** A direction, all of them equally often. */
function anywhere(random: Random) {
  const y = random() * 2 - 1;
  const turn = random() * Math.PI * 2;
  const wide = Math.sqrt(1 - y * y);
  return new Vector3(Math.cos(turn) * wide, y, Math.sin(turn) * wide);
}

type Cloud = { at: Vector3; radius: number };

/** Twigs all around some clouds. Inside of another cloud nobody would see them, so there are none. */
function leaves(
  builder: Builder,
  clouds: Cloud[],
  {
    random,
    count,
    long,
    name,
    bend,
    flat = 1,
  }: {
    random: Random;
    count: number;
    long: number;
    name: Twig;
    bend?: number;
    /** Below 1 the clouds are flatter than balls. */
    flat?: number;
  },
) {
  const cell = twigCell(name);
  const middle = new Vector3();
  for (const { at } of clouds) middle.addScaledVector(at, 1 / clouds.length);
  const [low, high] = [
    Math.min(...clouds.map(({ at, radius }) => at.y - radius)),
    Math.max(...clouds.map(({ at, radius }) => at.y + radius)),
  ];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (const cloud of clouds) {
    const start = random() * 7;
    for (let i = 0; i < count; i++) {
      // Even around the ball, with a little disorder.
      const y = 1 - ((i + 0.5) / count) * 2;
      const wide = Math.sqrt(1 - y * y);
      const out = new Vector3(
        Math.cos(start + i * golden) * wide,
        y,
        Math.sin(start + i * golden) * wide,
      )
        .addScaledVector(anywhere(random), 0.35)
        .normalize();
      const size = long * (0.8 + random() * 0.4);
      const place = cloud.at.clone().add(
        out
          .clone()
          .multiplyScalar(cloud.radius)
          .multiply(new Vector3(1, flat, 1)),
      );
      const deep = clouds.some(
        (other) => other !== cloud && other.at.distanceTo(place) < other.radius * 0.72,
      );
      if (deep) continue;
      // It grows out of the cloud and up to the light, and its tip hangs a little.
      const to = out
        .clone()
        .addScaledVector(anywhere(random), 0.75)
        .add(new Vector3(0, 0.18, 0))
        .normalize();
      const side = out.clone().addScaledVector(anywhere(random), 0.9).cross(to).cross(to).negate();
      if (side.lengthSq() < 0.01) side.copy(anywhere(random)).cross(to);
      side.normalize();
      const normal = out
        .clone()
        .multiplyScalar(0.75)
        .add(place.clone().sub(middle).normalize().multiplyScalar(0.45))
        .add(new Vector3(0, 0.25, 0))
        .normalize();
      const up = (place.y - low) / (high - low);
      const bright = (0.74 + 0.26 * up) * (0.86 + random() * 0.14);
      twig(builder, {
        at: place.clone().addScaledVector(to, -size * 0.62),
        to,
        side,
        long: size,
        wide: size,
        cell,
        normal,
        shade: [bright * 0.62, bright],
        bend: bend && bend * (0.5 + random()),
      });
    }
  }
}

type Broad = {
  twig: Twig;
  bark: Bark;
  seed: number;
  /** In metres: the whole height, where the crown begins, and how wide it is. */
  high: number;
  clear: number;
  wide: number;
  /** Where the crown is widest, from 0 below to 1 above. */
  belly: number;
};

const COUNTS: Record<Version, { twigs: number; long: number; sides: number; bend?: number }> = {
  near: { twigs: 46, long: 0.66, sides: 9, bend: 0.14 },
  middle: { twigs: 16, long: 1.12, sides: 5 },
  far: { twigs: 5, long: 1.9, sides: 3 },
  shade: { twigs: 3, long: 1.8, sides: 4 },
};

/** A tree with leaves: a trunk, branches, and a cloud of twigs at each of their ends. */
function broadTree({ twig: name, bark, seed, high, clear, wide, belly }: Broad, version: Version) {
  const random = scatter(seed);
  const builder = createBuilder();
  const { twigs, long, sides, bend } = COUNTS[version];
  const lean = [(random() - 0.5) * 0.35, (random() - 0.5) * 0.35] as const;
  const trunkAt = (y: number): Vec => {
    const part = y / high;
    const bow = Math.sin(part * 3) * 0.5 + part;
    return [lean[0] * bow, y, lean[1] * bow];
  };
  const thick = 0.42;
  const thickAt = (y: number) => mix(thick, 0.07, clamp(y / (high * 0.86)) ** 0.8);

  const clouds: Cloud[] = [];
  const radius = wide / 2;
  const crown = high - clear;
  const rings = [
    { up: 0.16, count: 4 },
    { up: 0.4, count: 5 },
    { up: 0.66, count: 4 },
  ];
  const branches: { from: number; to: Vector3; thick: number }[] = [];
  rings.forEach(({ up, count }, k) => {
    const start = random() * 7 + k;
    for (let i = 0; i < count; i++) {
      const angle = start + ((i + (random() - 0.5) * 0.45) / count) * Math.PI * 2;
      const y = clear + crown * (up + (random() - 0.5) * 0.1);
      // The outline of a crown: round, and widest at its belly.
      const out = Math.sqrt(1 - (Math.abs(up - belly) / Math.max(belly, 1 - belly)) ** 2.4);
      const cloud = radius * (0.4 + random() * 0.09);
      const far = Math.max(0.2, radius * out - cloud * 0.95);
      const to = new Vector3(Math.cos(angle) * far, y, Math.sin(angle) * far);
      clouds.push({ at: to, radius: cloud });
      branches.push({ from: Math.max(clear * 0.86, y - far * 0.95), to, thick: 0.15 - k * 0.03 });
    }
  });
  const top = trunkAt(high);
  clouds.push({
    at: new Vector3(top[0] * 0.8, high - radius * 0.5 - 0.35, top[2] * 0.8),
    radius: radius * 0.5,
  });
  clouds.push({ at: new Vector3(0, clear + crown * 0.45, 0), radius: radius * 0.5 });

  const steps = { near: 7, middle: 3, far: 1, shade: 2 }[version];
  const heights = Array.from({ length: steps + 1 }, (_, i) => (i / steps) * high * 0.86);
  const foot =
    version === "near"
      ? [
          { at: [0, -0.35, 0] as Vec, thick: thick * 1.95 },
          { at: [0, 0.06, 0] as Vec, thick: thick * 1.5 },
          { at: trunkAt(0.38), thick: thick * 1.08 },
        ]
      : [{ at: [0, -0.35, 0] as Vec, thick: thick * 1.3 }];
  wood(
    builder,
    [...foot, ...heights.slice(1).map((y) => ({ at: trunkAt(y), thick: thickAt(y) }))],
    { sides, bark },
  );
  if (version === "near" || version === "middle") {
    for (const { from, to, thick: wide } of branches) {
      const [x, y, z] = trunkAt(from);
      const bow = new Vector3(mix(x, to.x, 0.5), mix(y, to.y, 0.36), mix(z, to.z, 0.5));
      const points = [
        { at: [x, y, z] as Vec, thick: wide },
        { at: bow.toArray() as Vec, thick: wide * 0.72 },
        { at: to.toArray() as Vec, thick: wide * 0.3 },
      ];
      wood(builder, version === "near" ? points : [points[0]!, points[2]!], {
        sides: version === "near" ? 5 : 3,
        bark,
        shade: 0.72,
      });
    }
  }
  leaves(builder, clouds, { random, count: twigs, long, name, bend, flat: 0.92 });
  return builder.done();
}

/** A fir: a straight trunk with circles of branches that hang a little, shorter and shorter to the top. */
function firTree(
  { seed, high, clear, wide }: { seed: number; high: number; clear: number; wide: number },
  version: Version,
) {
  const random = scatter(seed);
  const builder = createBuilder();
  const cell = twigCell("fir");
  const counts = { near: 17, middle: 9, far: 5, shade: 6 }[version];
  const trunk = [
    { at: [0, -0.35, 0] as Vec, thick: 0.52 },
    { at: [0, 0.35, 0] as Vec, thick: 0.36 },
    { at: [0, high * 0.5, 0] as Vec, thick: 0.2 },
    { at: [0, high * 0.96, 0] as Vec, thick: 0.03 },
  ];
  wood(builder, version === "far" ? [trunk[0]!, trunk[3]!] : trunk, {
    sides: { near: 8, middle: 5, far: 3, shade: 4 }[version],
    bark: "brown",
  });
  for (let k = 0; k < counts; k++) {
    const part = (k + 0.3) / counts;
    const y = mix(clear, high * 0.985, part ** 0.94);
    const reach = (wide / 2) * (1 - part) ** 0.86 + 0.22;
    const around = Math.round(mix(version === "near" ? 9 : 6, 4, part));
    const start = random() * 7;
    for (let i = 0; i < around; i++) {
      const angle = start + ((i + (random() - 0.5) * 0.4) / around) * Math.PI * 2;
      const drop = mix(-0.42, 0.75, part ** 1.5) + (random() - 0.5) * 0.16;
      const out = new Vector3(Math.cos(angle), 0, Math.sin(angle));
      const to = out.clone().setY(drop).normalize();
      const across = new Vector3(-out.z, 0, out.x);
      const size = reach * (0.9 + random() * 0.2) * (version === "near" ? 1.06 : 1.15);
      const normal = out.clone().multiplyScalar(0.8).setY(0.62).normalize();
      const bright = (0.6 + 0.4 * part) * (0.86 + random() * 0.28);
      const roll = (random() - 0.5) * 0.7;
      const up = to.clone().cross(across).normalize();
      if (up.y < 0) up.negate();
      const card = {
        at: new Vector3(0, y, 0),
        to,
        long: size,
        wide: Math.max(size * 0.86, 0.5),
        cell,
        normal,
        shade: [bright * 0.35, bright] as [Shade, Shade],
      };
      const side = up
        .clone()
        .multiplyScalar(Math.cos(roll))
        .addScaledVector(across, Math.sin(roll));
      twig(builder, { ...card, side, bend: version === "near" ? -0.2 : undefined });
      // Seen from the side a flat branch would be a line, so a second one hangs through it.
      if (version !== "near" || i % 2)
        twig(builder, { ...card, side: side.clone().cross(to), wide: card.wide * 0.62 });
    }
  }
  return builder.done();
}

/** A bush: low clouds of leaves that begin on the ground. */
function bush(seed: number, version: Version) {
  const random = scatter(seed);
  const builder = createBuilder();
  const clouds = Array.from({ length: 5 }, (_, i): Cloud => {
    const angle = (i / 4) * Math.PI * 2 + random();
    const far = i === 4 ? 0 : 0.34;
    const radius = i === 4 ? 0.36 : 0.26 + random() * 0.06;
    return {
      at: new Vector3(
        Math.cos(angle) * far,
        radius + (i === 4 ? 0.22 : 0.02),
        Math.sin(angle) * far,
      ),
      radius,
    };
  });
  const [count, long] = { near: [24, 0.38], middle: [11, 0.52], far: [5, 0.75], shade: [4, 0.7] }[
    version
  ] as [number, number];
  leaves(builder, clouds, {
    random,
    count,
    long,
    name: "laurel",
    bend: version === "near" ? 0.12 : undefined,
  });
  return builder.done();
}

/** A small tree for a room, that grows out of a pot of this height. */
export function roomPlant(seed: number, pot: number) {
  const random = scatter(seed);
  const builder = createBuilder();
  const clouds: Cloud[] = [
    [0.02, 1.72, 0.03, 0.33],
    [0.2, 1.36, 0.08, 0.25],
    [-0.2, 1.46, -0.06, 0.26],
    [0.02, 1.24, -0.2, 0.22],
  ].map(([x, y, z, radius]) => ({ at: new Vector3(x!, y! + pot * 0.5, z!), radius: radius! }));
  for (const { at } of clouds) {
    const foot = new Vector3(at.x * 0.25, pot - 0.06, at.z * 0.25);
    const middle = new Vector3(at.x * 0.3 + (random() - 0.5) * 0.08, at.y * 0.6, at.z * 0.45);
    wood(
      builder,
      [
        { at: foot.toArray() as Vec, thick: 0.045 },
        { at: middle.toArray() as Vec, thick: 0.034 },
        { at: at.toArray() as Vec, thick: 0.014 },
      ],
      { sides: 5, bark: "brown" },
    );
  }
  leaves(builder, clouds, { random, count: 22, long: 0.36, name: "laurel", bend: 0.12 });
  return builder.done();
}

/** Tall grass: blades that rise together and bow to all sides. They have no picture, only the colour of the plant. */
function grass(seed: number, version: Version) {
  const random = scatter(seed);
  const builder = createBuilder();
  const { u, v: from } = whiteCell();
  const uv: [number, number] = [u, from];
  const [count, wide] = { near: [34, 0.024], middle: [13, 0.06], far: [6, 0.13], shade: [6, 0.1] }[
    version
  ] as [number, number];
  for (let i = 0; i < count; i++) {
    const turn = ((i + random() * 0.8) / count) * Math.PI * 2 * 3;
    const lean = 0.08 + random() ** 0.8 * 0.42;
    const high = (0.62 + random() * 0.3) * (1 - lean * 0.35);
    const out = new Vector3(Math.cos(turn), 0, Math.sin(turn));
    const foot = out.clone().multiplyScalar(random() * 0.09);
    const side = new Vector3(-out.z, 0, out.x)
      .addScaledVector(out, (random() - 0.5) * 1.2)
      .normalize();
    const normal = out.clone().multiplyScalar(0.55).setY(0.8).normalize();
    const steps = version === "near" ? 3 : 2;
    const tone = 0.78 + random() * 0.22;
    builder.net(
      Array.from({ length: steps + 1 }, (_, k) => {
        const part = k / steps;
        const at = foot
          .clone()
          .addScaledVector(out, lean * part ** 2)
          .setY(high * part * (1 - 0.18 * part * lean));
        const half = (wide * (1 - part ** 2 * 0.92)) / 2;
        const shade = tone * mix(0.32, 1, part);
        return [-half, half].map((by) => ({
          at: at.clone().addScaledVector(side, by),
          normal,
          uv,
          shade,
        }));
      }),
    );
  }
  return builder.done();
}

/** The pieces of the hedge around the city are about so long. */
export const HEDGE = 6.5;

/** A piece of a cut hedge along x: a dark inside that nobody can look through, and twigs on its sides. */
function hedge({ high, deep }: { high: number; deep: number }, version: Version) {
  const random = scatter(77);
  const builder = createBuilder();
  const { u, v: from } = whiteCell();
  const [half, back] = [deep / 2 - 0.16, high - 0.14];
  const outline: { at: [number, number]; normal: Vec }[] = [
    { at: [half, -0.6], normal: [0, 0.1, 1] },
    { at: [half, back], normal: [0, 0.6, 0.8] },
    { at: [-half, back], normal: [0, 0.6, -0.8] },
    { at: [-half, -0.6], normal: [0, 0.1, -1] },
  ];
  builder.net(
    [HEDGE / 2, -HEDGE / 2].map((x) =>
      outline.map(({ at: [z, y], normal }) => ({
        at: new Vector3(x, y, z),
        normal: v(normal),
        uv: [u, from] as [number, number],
        // Without a picture it has the colour of leaves in the shade.
        shade: 0.16,
      })),
    ),
  );
  const cell = twigCell("laurel");
  const [each, long] = {
    near: [0.28, 0.4],
    middle: [0.45, 0.6],
    far: [0.8, 0.95],
    shade: [0.8, 0.8],
  }[version] as [number, number];
  const around = high * 2 + deep;
  for (let along = each / 2; along < around; along += each) {
    for (let x = (each - HEDGE) / 2; x < HEDGE / 2; x += each) {
      const down = along < high ? along : along < high + deep ? high : around - along;
      const z =
        along < high ? deep / 2 : along < high + deep ? deep / 2 - (along - high) : -deep / 2;
      const isTop = along >= high && along < high + deep;
      const out = isTop ? new Vector3(0, 1, 0) : new Vector3(0, 0, Math.sign(z));
      const to = out
        .clone()
        .multiplyScalar(0.55)
        .addScaledVector(anywhere(random), 0.8)
        .add(new Vector3(0, isTop ? 0.1 : 0.5, 0))
        .normalize();
      const side = to.clone().cross(out).cross(to);
      if (side.lengthSq() < 0.02) side.copy(anywhere(random)).cross(to);
      const bright = mix(0.55, 1, down / high) * (0.8 + random() * 0.3);
      twig(builder, {
        at: new Vector3(x + (random() - 0.5) * each, down, z)
          .addScaledVector(to, -long * 0.6)
          .addScaledVector(out, -0.08),
        to,
        side: side.normalize(),
        long,
        wide: long,
        cell,
        normal: out
          .clone()
          .multiplyScalar(0.8)
          .add(new Vector3(0, 0.5, 0))
          .normalize(),
        shade: [bright * 0.55, bright],
      });
    }
  }
  return builder.done();
}

/** Everything that grows, by its name. The first part of a name is what the colours of a skin are for. */
export const PLANTS = {
  "oak-0": (version) =>
    broadTree(
      { twig: "oak", bark: "grey", seed: 3, high: 7.4, clear: 2.35, wide: 4.5, belly: 0.42 },
      version,
    ),
  "oak-1": (version) =>
    broadTree(
      { twig: "oak", bark: "grey", seed: 14, high: 6.9, clear: 2.2, wide: 4.6, belly: 0.36 },
      version,
    ),
  "beech-0": (version) =>
    broadTree(
      { twig: "beech", bark: "grey", seed: 25, high: 7.6, clear: 2.3, wide: 4.1, belly: 0.34 },
      version,
    ),
  "beech-1": (version) =>
    broadTree(
      { twig: "beech", bark: "grey", seed: 39, high: 7.2, clear: 2.4, wide: 4.4, belly: 0.4 },
      version,
    ),
  "fir-0": (version) => firTree({ seed: 6, high: 7.6, clear: 0.75, wide: 4.1 }, version),
  "fir-1": (version) => firTree({ seed: 9, high: 7, clear: 0.6, wide: 3.7 }, version),
  "laurel-0": (version) => bush(2, version),
  "laurel-1": (version) => bush(5, version),
  "grass-0": (version) => grass(12, version),
  "grass-1": (version) => grass(29, version),
  hedge: (version) => hedge({ high: 1.6, deep: 1.7 }, version),
} satisfies Record<string, (version: Version) => BufferGeometry>;
export type Plant = keyof typeof PLANTS;
