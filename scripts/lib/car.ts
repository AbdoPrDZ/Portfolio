// The car: a free model of a famous muscle car, without its names and signs, and with a hundredth of its triangles.
// Its colours are left out: each point says only what it is made of, and how much light of the sky it gets.

import { CAR_PARTS, partPlace, type CarPart } from "../../src/scene/car/parts.ts";
import { cabin, doorPanel, steering } from "./car-cabin.ts";
import { innerOf, inDoor, lining } from "./car-doors.ts";
import { mirrored, soft, tidy, together, type V3 } from "./car-solids.ts";
import { lightIn, outside } from "./corners.ts";
import { openModel, readNumbers } from "./glb.ts";
import type { Packed } from "./objects.ts";
import type { Shape } from "./simplify.ts";
import { thin } from "./thin.ts";
import { facing, turned, type Profile } from "./turned.ts";

/** Four rows of four numbers, column after column, as in the file. */
type Matrix = number[];

const SAME: Matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const times = (a: Matrix, b: Matrix): Matrix =>
  Array.from({ length: 16 }, (_, i) =>
    [0, 1, 2, 3].reduce((sum, k) => sum + a[(i % 4) + k * 4]! * b[Math.floor(i / 4) * 4 + k]!, 0),
  );

/** Where its axles are in the file, along the car, and the middle of its wheels: to a side, and up. */
const AXLES = { front: 1.82, rear: -1.13 };
const WHEEL = { side: 0.785, up: 0.361 };
/** On the site the car stands with the middle between its axles on 0. */
const MIDDLE = (AXLES.front + AXLES.rear) / 2;
/** The wheels stand further out than in the file, under wider arches. */
const WIDER = 0.05;
/** The middle of the seats in the file. Behind `from` a dark pane belongs to the lights. */
const SEATS = { y: 0.9, z: 0, from: -1.6 };
/** The guard on the lip under the nose: up to this height, and from here to the front. */
const GUARD = { high: 0.222, from: 1.4 };

/** What the materials of the file are here. What is not in this list is left out: names, signs, and what nobody sees. */
const MADE_OF: Record<string, CarPart> = {
  Body: "paint",
  FuelCap: "trim",
  LogosAndText: "trim",
  GrilleBack: "grille",
  VoidFenders: "trim",
  VoidBottom: "trim",
  Window: "window",
  Clear: "glass",
  ClearRed: "taillight",
  "Material.002": "trim",
  Exhaust: "metal",
  EmissionWhite: "headlight",
  "Material.001": "headlight",
  "Metal_-_Chrome_-_Rough_0.2": "mirror",
  emissionRed: "signal",
  Wheel: "rim",
  "Material.003": "metal",
  "Material.032": "caliper",
};
/** By the name of their part: the signs of the maker, and what is drawn in another way here. */
const LEFT_OUT = /^(HellcatLogo|SRT|DODGE|Tire|Grille|ExhaustPipes|Circle)/;
const isWheel = (name: string) => /^(Wheel|Bolts)/.test(name);

/**
 * Behind the openings of the hood lie dark plates. The city draws the honeycomb of all grilles on them, instead of
 * tens of thousands of slats. Four corners in the file, counted from the front of each plate.
 */
const PLATES: { corners: [V3, V3, V3, V3]; looks: V3 }[] = [
  {
    corners: [
      [-0.73, 0.875, 2.31],
      [0.73, 0.875, 2.31],
      [0.73, 0.875, 1.98],
      [-0.73, 0.875, 1.98],
    ],
    looks: [0, 1, 0],
  },
  {
    corners: [
      [-0.19, 0.955, 2.29],
      [0.19, 0.955, 2.29],
      [0.19, 1.018, 2.29],
      [-0.19, 1.018, 2.29],
    ],
    looks: [0, 0, 1],
  },
];

/**
 * Dark boxes inside the body, so that no daylight comes through its gaps. From one corner to the other, on the site. The
 * first ones fill a car that is shut, and the others leave room for its seats.
 */
const CORE: [V3, V3][] = [
  [
    [-0.62, 0.34, -2.3],
    [0.62, 0.98, 1.9],
  ],
  [
    [-0.5, 0.98, -1.15],
    [0.5, 1.3, 0.25],
  ],
];

const AROUND_SEATS: [V3, V3][] = [
  [
    [-0.62, 0.34, -2.3],
    [0.62, 0.98, -1.42],
  ],
  [
    [-0.62, 0.34, 0.86],
    [0.62, 0.9, 1.9],
  ],
];

/** So much light every corner in the car gets from its walls, and how much brighter the rest is than the sky alone. */
const BOUNCES = 0.42;
const BRIGHTER = 2.2;
/** The same light everywhere, for what turns. */
const shaded = (shape: Shape, light: number): Shape => ({
  ...shape,
  pictures: shape.pictures.map((v, i) => (i % 2 ? light : v)),
});

type Piece = { name: string; part: CarPart; shape: Shape };

function piecesOf(file: string): Piece[] {
  const model = openModel(file);
  const { json } = model;
  const pieces: Piece[] = [];
  const visit = (index: number, before: Matrix, parent: string) => {
    const {
      name = "",
      mesh,
      matrix,
      translation,
      rotation,
      scale,
      children = [],
    } = json.nodes[index];
    if (translation || rotation || scale) throw new Error(`"${name}" is moved in a new way`);
    const whole = times(before, matrix ?? SAME);
    if (mesh !== undefined && !LEFT_OUT.test(parent)) {
      for (const primitive of json.meshes[mesh].primitives) {
        const part = MADE_OF[json.materials[primitive.material].name as string];
        if (!part) continue;
        const numbers = (of: number) => [...readNumbers(model, of).values];
        const at = numbers(primitive.attributes.POSITION);
        const light = numbers(primitive.attributes.NORMAL);
        const moved = (all: number[], moves: 0 | 1) => {
          const out: number[] = [];
          for (let i = 0; i < all.length; i += 3) {
            const own = [0, 1, 2].map(
              (r) =>
                whole[r]! * all[i]! +
                whole[r + 4]! * all[i + 1]! +
                whole[r + 8]! * all[i + 2]! +
                whole[r + 12]! * moves,
            ) as V3;
            const long = moves ? 1 : Math.hypot(...own) || 1;
            out.push(own[0] / long, own[1] / long, own[2] / long);
          }
          return out;
        };
        pieces.push({
          name: parent,
          part,
          // Some parts are mirrored in the file, so their triangles would look to the inside.
          shape: facing({
            places: moved(at, 1),
            lights: moved(light, 0),
            pictures: at.flatMap((_, i) => (i % 3 ? [] : [partPlace(part), 1])),
            order: numbers(primitive.indices),
          }),
        });
      }
    }
    for (const child of children) visit(child, whole, name);
  };
  for (const root of json.scenes[0].nodes) visit(root, SAME, "");
  return pieces;
}

const limits = ({ places }: Shape) =>
  [0, 1, 2].map((axis) => {
    let [low, high] = [Infinity, -Infinity];
    for (let i = axis; i < places.length; i += 3) {
      low = Math.min(low, places[i]!);
      high = Math.max(high, places[i]!);
    }
    return { low, high };
  });
const count = ({ order }: Shape) => order.length / 3;

const plate = ({ corners, looks }: (typeof PLATES)[number]): Piece => ({
  name: "plate",
  part: "grille",
  shape: {
    places: corners.flat(),
    lights: corners.flatMap(() => looks),
    pictures: corners.flatMap(() => picture("grille")),
    order: [0, 1, 2, 0, 2, 3],
  },
});

function box([from, to]: (typeof CORE)[number]): Shape {
  const shape: Shape = { places: [], lights: [], pictures: [], order: [] };
  for (let axis = 0; axis < 3; axis++) {
    for (const side of [from, to]) {
      const first = shape.places.length / 3;
      const looks: V3 = [0, 0, 0];
      looks[axis] = side === to ? 1 : -1;
      for (const [u, v] of [
        [from, from],
        [to, from],
        [to, to],
        [from, to],
      ] as const) {
        const at: V3 = [...side];
        at[(axis + 1) % 3] = u[(axis + 1) % 3]!;
        at[(axis + 2) % 3] = v[(axis + 2) % 3]!;
        shape.places.push(...at);
        shape.lights.push(...looks);
        shape.pictures.push(...picture("trim"));
      }
      const three = side === to ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      shape.order.push(...three.map((i) => i + first));
    }
  }
  return shape;
}

/** Every point at another place. */
const placed = (shape: Shape, to: (at: V3) => V3): Shape => ({
  ...shape,
  places: Array.from({ length: shape.places.length / 3 }, (_, i) =>
    to([shape.places[i * 3]!, shape.places[i * 3 + 1]!, shape.places[i * 3 + 2]!]),
  ).flat(),
});

/** Only the triangles that are wanted, by their middle and by where they look. */
function only(shape: Shape, wants: (middle: V3, looks: V3) => boolean): Shape {
  const { places, lights, order } = shape;
  const kept: number[] = [];
  for (let i = 0; i < order.length; i += 3) {
    const own = order.slice(i, i + 3);
    const [middle, looks] = [places, lights].map((all) =>
      [0, 1, 2].map((axis) => own.reduce((sum, p) => sum + all[p * 3 + axis]!, 0) / 3),
    ) as [V3, V3];
    if (wants(middle, looks)) kept.push(...own);
  }
  return tidy({ ...shape, order: kept });
}

/** The panes around the seats have rolled seams of tiny triangles. Without what looks into the car they end cleanly. */
const pane = (shape: Shape) =>
  only(shape, ([x, y, z], [lx, ly, lz]) => {
    if (z < SEATS.from) return true;
    const to: V3 = [x, y - SEATS.y, z - SEATS.z];
    return to[0] * lx + to[1] * ly + to[2] * lz > 0.5 * Math.hypot(...to) * Math.hypot(lx, ly, lz);
  });

/** The plates around the wheels bulge to the outside, softly, so the wider wheels fit under them. */
const wide = ([x, y, z]: V3): V3 => {
  const far = Math.min(
    ...[AXLES.front, AXLES.rear].map((along) => Math.hypot(y - WHEEL.up, z - along)),
  );
  const out = soft(0.72, 0.42, far) * soft(0.6, 0.82, Math.abs(x)) * WIDER;
  return [x + Math.sign(x) * out, y, z];
};

const picture = (part: CarPart): [number, number] => [partPlace(part), 1];

/** The guard at the lowest edge of the nose has its own colour, as on the fastest cars of this kind. */
function guarded(shape: Shape): Shape {
  const { places, pictures, order } = shape;
  const out: Shape = {
    ...shape,
    places: [...places],
    lights: [...shape.lights],
    pictures: [...pictures],
  };
  const known = new Map<number, number>();
  const dyed = order.map((point, i) => {
    const three = order.slice(i - (i % 3), i - (i % 3) + 3);
    const isGuard =
      pictures[point * 2] === partPlace("trim") &&
      three.every((p) => places[p * 3 + 1]! < GUARD.high && places[p * 3 + 2]! > GUARD.from);
    if (!isGuard) return point;
    let own = known.get(point);
    if (own === undefined) {
      own = out.places.length / 3;
      known.set(point, own);
      for (let k = 0; k < 3; k++) {
        out.places.push(places[point * 3 + k]!);
        out.lights.push(shape.lights[point * 3 + k]!);
      }
      out.pictures.push(...picture("lip"));
    }
    return own;
  });
  return { ...out, order: dyed };
}

/** A low tyre with a soft shoulder and four grooves, seen from the side of the wheel. */
const TYRE: Profile = [
  [-0.128, 0.272],
  [-0.15, 0.288],
  [-0.157, 0.312],
  [-0.15, 0.338],
  [-0.13, 0.354],
  [-0.09, 0.36],
  [-0.086, 0.351],
  [-0.074, 0.351],
  [-0.07, 0.36],
  [-0.028, 0.361],
  [-0.024, 0.352],
  [-0.012, 0.352],
  [-0.008, 0.361],
  [0.008, 0.361],
  [0.012, 0.352],
  [0.024, 0.352],
  [0.028, 0.361],
  [0.07, 0.36],
  [0.074, 0.351],
  [0.086, 0.351],
  [0.09, 0.36],
  [0.13, 0.354],
  [0.15, 0.338],
  [0.157, 0.312],
  [0.15, 0.288],
  [0.128, 0.272],
];
/** Far away six corners are enough. */
const SIMPLE_TYRE: Profile = [
  [-0.128, 0.272],
  [-0.155, 0.32],
  [-0.12, 0.361],
  [0.12, 0.361],
  [0.155, 0.32],
  [0.128, 0.272],
];
/** The disc of the brake: its side, its rim, and the step to its hub. */
const DISC: Profile = [
  [0.028, 0.252],
  [0.05, 0.252],
  [0.05, 0.13],
  [0.075, 0.12],
  [0.075, 0],
];
/** Behind the spokes, so nobody looks through the wheel. */
const BACK: Profile = [
  [0.0, 0.272],
  [0.0, 0],
];

/** Behind its seats the free model has a wall and a shelf, which nobody sees from outside. Here others stand there. */
const isBehindSeats = ([x, y, z]: V3) =>
  Math.abs(x) < 0.72 && y > 0.94 && y < 1.21 && z < -0.93 && z > -1.95;
/** The front edge of the dark band over the rear window. Only those who sit in the car see it. */
const isRoofEdge = ([, y, z]: V3, [, , ahead]: V3) =>
  ahead > 0.9 && y > 1.36 && z < -0.99 && z > -1.05;

/** The roof and its posts from below: over this height, between these places along the car, and so far under the plate. */
const CEILING = { over: 1.03, from: -1.78, to: 0.98, under: 0.016, triangles: 2_400 };
/** Before and behind the panes at both ends only the posts beside them belong to it, and not the plates under them. */
const isCeiling = ([x, y, z]: V3, [, up]: V3) =>
  y > CEILING.over &&
  z > CEILING.from &&
  z < CEILING.to &&
  (z < 0.55 || (up < 0.6 && Math.abs(x) > 0.55)) &&
  (z > -0.95 || Math.abs(x) > 0.58 || y > 1.31);
/** The plates of the car from the inside. Where it has panes, they stay open. */
function ceiling(shape: Shape): Shape {
  const { under, triangles } = CEILING;
  const plates = thin(only(shape, isCeiling), triangles);
  const { places, lights, pictures, order } = plates;
  return {
    places: places.map((v, i) => v - lights[i]! * under),
    lights: lights.map((v) => -v),
    pictures: asRoof(pictures),
    order: order.map((_, i) => order[i - (i % 3) + [0, 2, 1][i % 3]!]!),
  };
}
const asRoof = (pictures: number[]) => pictures.map((v, i) => (i % 2 ? v : partPlace("roof")));

/** So many triangles are left of each thing, near the visitor and far from them. */
const LEFT = {
  near: {
    paint: 11_500,
    trim: 7_200,
    rest: 4_600,
    glass: 600,
    rim: 3_600,
    brake: 700,
    cabin: 27_000,
  },
  door: { paint: 1_500, trim: 500, rest: 500 },
  far: { body: 3_000, door: 260, glass: 60, rim: 260 },
};

/**
 * `body`, `glass`, one `wheel` and its brake before or behind the axle, near and far. The car looks to +z, stands on 0
 * and has its middle between its axles. The wheel is one of the left side: its outside looks to +x.
 */
export function carShapes(file: string): Packed[] {
  const pieces = [...piecesOf(file), ...PLATES.map(plate)];
  const of = (test: (piece: Piece) => boolean) =>
    together(
      pieces.filter(test).map(({ part, shape }) => (part === "window" ? pane(shape) : shape)),
    );
  const centred = (shape: Shape) => placed(shape, ([x, y, z]) => [x, y, z - MIDDLE]);

  const isOutside = ({ name, part }: Piece) =>
    !isWheel(name) && part !== "glass" && part !== "caliper";
  const made = (wants: (part: CarPart) => boolean) =>
    of((piece) => isOutside(piece) && wants(piece.part));
  const isPlate = (place: number) => place === partPlace("paint") || place === partPlace("trim");
  const whole = placed(
    made(() => true),
    wide,
  );
  const seen = guarded(outside(centred(whole), (place) => !isPlate(place)));
  /** Only what is made of some parts. */
  const share = (all: Shape, wants: (part: CarPart) => boolean): Shape => {
    const places = new Set(CAR_PARTS.filter(wants).map(partPlace));
    const order: number[] = [];
    for (let i = 0; i < all.order.length; i += 3)
      if (places.has(all.pictures[all.order[i]! * 2]!)) order.push(...all.order.slice(i, i + 3));
    return tidy({ ...all, order });
  };
  const lighter = (all: Shape, left: { paint: number; trim: number; rest: number }) =>
    together([
      thin(
        share(all, (part) => part === "paint"),
        left.paint,
      ),
      thin(
        share(all, (part) => part === "trim"),
        left.trim,
      ),
      thin(
        share(all, (part) => part !== "paint" && part !== "trim"),
        left.rest,
      ),
    ]);
  const isDoor = ([x, y, z]: V3) => Math.abs(x) > 0.45 && inDoor(y, z + MIDDLE);
  const outer = lighter(
    only(seen, (at) => !isDoor(at)),
    LEFT.near,
  );
  const dark = share(outer, (part) => part === "trim");
  const near = together([
    share(outer, (part) => part !== "trim"),
    only(dark, (at, looks) => !isBehindSeats(at) && !isRoofEdge(at, looks)),
  ]);
  const edge = only(dark, isRoofEdge);
  const doors = [1, -1].map((side) =>
    lighter(
      only(seen, (at) => isDoor(at) && at[0] * side > 0),
      LEFT.door,
    ),
  );
  const [core, around] = [CORE, AROUND_SEATS].map((boxes) => together(boxes.map(box))) as [
    Shape,
    Shape,
  ];
  const isPane = (part: CarPart) => part === "window";
  const plates = (all: Shape) => share(all, (part) => !isPane(part));
  const inside = together([
    ...cabin(MIDDLE, ceiling(share(near, (part) => part === "paint" || part === "trim"))),
    { ...edge, pictures: asRoof(edge.pictures) },
  ]);
  const far = together([thin(near, LEFT.far.body), core]);
  const farDoors = doors.map((door) => thin(door, LEFT.far.door));
  // The glass at the back looks to the inside in the file, and nobody misses it.
  const lamps = only(centred(of(({ part }) => part === "glass")), ([, , z]) => z > 0);

  /** The things of the wheel that stands at the left side before or behind, in the middle of itself. */
  const ofWheel = (part: CarPart, along: number) =>
    placed(
      only(
        of((piece) => piece.part === part && (part === "caliper" || isWheel(piece.name))),
        ([x, , z]) => x > 0 && Math.abs(z - along) < 0.5,
      ),
      ([x, y, z]) => [x - WHEEL.side, y - WHEEL.up, z - along],
    );
  const spokes = outside(ofWheel("rim", AXLES.front));
  const bolts = ofWheel("metal", AXLES.front);
  const round = (profile: Profile, parts: number, part: CarPart) =>
    facing(turned(profile, parts, picture(part)));
  const rim = thin(spokes, LEFT.near.rim);
  const wheel = together([
    rim,
    thin(bolts, 200),
    round(TYRE, 48, "tyre"),
    round(DISC, 32, "metal"),
    round(BACK, 24, "trim"),
  ]);
  const wheelFar = together([
    thin(rim, LEFT.far.rim),
    round(SIMPLE_TYRE, 18, "tyre"),
    round(BACK, 12, "trim"),
  ]);

  const lit = (shape: Shape, others: Shape[] = [], rolls = false): Shape => {
    const light = lightIn(shape, others, rolls);
    return { ...shape, pictures: shape.pictures.map((v, i) => (i % 2 ? light[(i - 1) / 2]! : v)) };
  };
  // The wheels stand in the light of the body.
  const standing = [1, -1].flatMap((side) =>
    [AXLES.front, AXLES.rear].map((along) =>
      placed(wheelFar, ([x, y, z]) => [
        (x + WHEEL.side + WIDER) * side,
        y + WHEEL.up,
        z + along - MIDDLE,
      ]),
    ),
  );
  // Into the car the light comes through its panes. In there it goes from wall to wall, so no corner is black.
  const shell = [plates(near), ...doors.map(plates), around];
  const litInside = (shape: Shape, others: Shape[]): Shape => {
    const { pictures } = lit(shape, [...shell, ...others]);
    return {
      ...shape,
      pictures: pictures.map((v, i) =>
        i % 2 ? BOUNCES + (1 - BOUNCES) * Math.min(1, v * BRIGHTER) : v,
      ),
    };
  };
  const panel = doorPanel(lining(MIDDLE), innerOf);
  const closed = [near, core, ...standing];
  return [
    {
      name: "body",
      shape: together([lit(near, [core, ...doors, ...standing]), lit(around, [near])]),
    },
    { name: "core", shape: lit(core, [near]) },
    { name: "cabin", shape: litInside(inside, [panel, mirrored(panel)]) },
    { name: "body-far", shape: lit(far, [...farDoors, ...standing]) },
    ...["left", "right"].flatMap((side, i) => [
      {
        name: `door-${side}`,
        shape: together([lit(doors[i]!, closed), litInside(i ? mirrored(panel) : panel, [inside])]),
      },
      { name: `door-${side}-far`, shape: lit(farDoors[i]!, closed) },
    ]),
    { name: "steering", shape: shaded(together(steering()), 0.75) },
    { name: "glass", shape: thin(lamps, LEFT.near.glass) },
    { name: "glass-far", shape: thin(lamps, LEFT.far.glass) },
    { name: "wheel", shape: lit(wheel, [], true) },
    { name: "wheel-far", shape: lit(wheelFar, [], true) },
    {
      name: "brake-front",
      shape: lit(thin(ofWheel("caliper", AXLES.front), LEFT.near.brake), [], true),
    },
    {
      name: "brake-rear",
      shape: lit(thin(ofWheel("caliper", AXLES.rear), LEFT.near.brake), [], true),
    },
  ].map((packed) => {
    const box = limits(packed.shape);
    console.log(
      `  ${packed.name}: ${count(packed.shape)} triangles, ${box.map(({ low, high }) => `${low.toFixed(2)}…${high.toFixed(2)}`).join(" ")}`,
    );
    return packed;
  });
}
