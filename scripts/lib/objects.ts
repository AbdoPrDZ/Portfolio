// Realistic furniture and street objects: takes parts of free models, makes them light, builds what is needed out of
// them, and puts all their pictures into one. Then everything that stands on a floor can be drawn together.

import { existsSync } from "node:fs";
import sharp from "sharp";
import { OBJECT_CELLS, OBJECT_PICTURE, type ObjectCell } from "../../src/scene/building/atlas.ts";
import { openModel, readNumbers } from "./glb.ts";
import { simplify, type Shape } from "./simplify.ts";

type V3 = [number, number, number];

/** Changes the places of a shape, and its lights with a turn or a mirror. Its triangles then look the right way. */
function moved(shape: Shape, change: (at: V3) => V3, turn: (light: V3) => V3 = (l) => l): Shape {
  const each = (from: number[], how: (one: V3) => V3) =>
    Array.from({ length: from.length / 3 }, (_, i) =>
      how(from.slice(i * 3, i * 3 + 3) as V3),
    ).flat();
  const [a, b, c] = [turn([1, 0, 0]), turn([0, 1, 0]), turn([0, 0, 1])];
  const mirrors =
    a[0] * (b[1] * c[2] - b[2] * c[1]) -
      a[1] * (b[0] * c[2] - b[2] * c[0]) +
      a[2] * (b[0] * c[1] - b[1] * c[0]) <
    0;
  const order = mirrors
    ? shape.order.map((_, i, all) => all[i - (i % 3) + [0, 2, 1][i % 3]!]!)
    : [...shape.order];
  return {
    places: each(shape.places, change),
    lights: each(shape.lights, turn),
    pictures: [...shape.pictures],
    order,
  };
}

function together(...shapes: Shape[]): Shape {
  const whole: Shape = { places: [], lights: [], pictures: [], order: [] };
  for (const { places, lights, pictures, order } of shapes) {
    const first = whole.places.length / 3;
    whole.places.push(...places);
    whole.lights.push(...lights);
    whole.pictures.push(...pictures);
    whole.order.push(...order.map((i) => i + first));
  }
  return whole;
}

/** The parts of a model by the names of its nodes and materials, where they are in the file. */
function partsOf(folder: string) {
  const id = folder.split(/[\\/]/).at(-1)!;
  const model = openModel(`${folder}/${id}_1k.gltf`);
  const { json } = model;
  return (name: string, material?: string): Shape => {
    const node = json.nodes.find((one: { name: string }) => one.name === name);
    if (!node) throw new Error(`${id} has no part "${name}"`);
    const primitive = json.meshes[node.mesh].primitives.find(
      (one: { material: number }) =>
        !material || json.materials[one.material].name.endsWith(material),
    );
    const numbers = (index: number) => [...readNumbers(model, index).values];
    const shape: Shape = {
      places: numbers(primitive.attributes.POSITION),
      lights: numbers(primitive.attributes.NORMAL),
      pictures: numbers(primitive.attributes.TEXCOORD_0),
      order: numbers(primitive.indices),
    };
    const [x, y, z] = node.translation ?? [0, 0, 0];
    const [a, b, c, w] = node.rotation ?? [0, 0, 0, 1];
    const turn = ([px, py, pz]: V3): V3 => {
      const [tx, ty, tz] = [2 * (b * pz - c * py), 2 * (c * px - a * pz), 2 * (a * py - b * px)];
      return [
        px + w * tx + b * tz - c * ty,
        py + w * ty + c * tx - a * tz,
        pz + w * tz + a * ty - b * tx,
      ];
    };
    const change = (at: V3): V3 => {
      const [px, py, pz] = turn(at);
      return [px + x, py + y, pz + z];
    };
    return moved(shape, change, turn);
  };
}

/** Moves the places in the picture of a model to its cell in the picture of all of them. */
function inCell(shape: Shape, cell: ObjectCell): Shape {
  const [left, top, wide, high] = OBJECT_CELLS[cell];
  const { width, height } = OBJECT_PICTURE;
  // Not to the very edge, or the picture beside it would shine through from far away.
  const inside = (value: number, size: number) =>
    (Math.min(1, Math.max(0, value)) * (size - 6) + 3) / size;
  return {
    ...shape,
    pictures: shape.pictures.map((value, i) =>
      i % 2
        ? 1 - (top + inside(value, high) * high) / height
        : (left + inside(value, wide) * wide) / width,
    ),
  };
}

export type Packed = { name: string; shape: Shape };

/** Puts its middle over the zero point. Of several shapes: the middle of all of them. */
function centred(...shapes: Shape[]): Shape[] {
  const limits = [0, 2].map((axis) => {
    const all = shapes.flatMap(({ places }) => places.filter((_, i) => i % 3 === axis));
    return (Math.min(...all) + Math.max(...all)) / 2;
  });
  return shapes.map((shape) => moved(shape, ([x, y, z]) => [x - limits[0]!, y, z - limits[1]!]));
}

/** All models, each with its zero point on the ground in its middle and its front to +z. */
export function objectShapes(from: string): Packed[] {
  const chair = partsOf(`${from}/polyhaven/models/modern_arm_chair_01`);
  const wood = simplify(chair("modern_arm_chair_01", "legs"), 760);
  const pillow = simplify(chair("modern_arm_chair_01", "pillow"), 620);
  const [legs, cover] = centred(inCell(wood, "chair"), inCell(pillow, "leather"));
  const chairs = { wood: legs!, pillow: cover! };

  /** The middle of the sofa is the chair again: three pillows, and its wood is pushed apart. */
  const SEAT = 0.655;
  const sofa = {
    wood: moved(chairs.wood, ([x, y, z]) => [x + Math.sign(x) * SEAT, y, z]),
    pillow: together(
      ...[-SEAT, 0, SEAT].map((by) => moved(chairs.pillow, ([x, y, z]) => [x + by, y, z])),
    ),
  };

  const table = partsOf(`${from}/polyhaven/models/modern_coffee_table_01`);
  const top = simplify(table("modern_coffee_table_01"), 420);
  const across = moved(
    inCell(top, "table"),
    ([x, y, z]) => [z, y, -x],
    ([x, y, z]) => [z, y, -x],
  );

  // The bench lies in its file as a kit, with room between its parts. Here they are screwed together.
  const street = partsOf(`${from}/polyhaven/models/modular_street_seating`);
  const part = (name: string, count: number, cell: ObjectCell, [x, y]: [number, number] = [0, 0]) =>
    moved(inCell(simplify(street(name), count), cell), ([px, py, pz]) => [
      px + 1.16 + x,
      py + y,
      pz,
    ]);
  const mirrored = (shape: Shape) =>
    moved(
      shape,
      ([x, y, z]) => [-x, y, z],
      ([x, y, z]) => [-x, y, z],
    );
  const leg = part("legs_single", 90, "supports", [0.19, 0]);
  const arm = part("arm_rest_01", 64, "armrests", [0.19, -0.1]);
  const bench = together(
    part("seat", 84, "timber"),
    part("seat_back", 52, "timber"),
    ...[leg, arm].flatMap((one) => [one, mirrored(one)]),
    part("back_support_r", 48, "armrests", [0.06, 0]),
    part("back_support_l", 48, "armrests", [-0.06, 0]),
    part("suspended_support_01", 50, "supports", [0, 0.11]),
    part("crossbar", 16, "armrests", [0, 0.11]),
  );
  // From the other end of a street a bench is a few boards.
  const boards = together(
    slab([0, 0.437, 0], [1.84, 0.026, 0.6], "timber"),
    slab([0, 0.68, -0.316], [1.68, 0.36, 0.05], "timber"),
    ...[-0.95, 0.95].flatMap((x) => [
      slab([x, 0.22, 0], [0.07, 0.43, 0.5], "supports"),
      slab([x, 0.66, 0], [0.07, 0.04, 0.58], "armrests"),
    ]),
  );
  const [benches, benchesFar] = centred(bench, boards);

  return [
    { name: "armchair", shape: chairs.wood },
    { name: "armchair-cover", shape: chairs.pillow },
    { name: "couch", shape: sofa.wood },
    { name: "couch-cover", shape: sofa.pillow },
    { name: "table", shape: across },
    { name: "bench", shape: benches! },
    { name: "bench-far", shape: benchesFar! },
    { name: "rug-cover", shape: rug(4.4, 2.9) },
    ...bin(),
    ...planter(),
  ];
}

type Piece = [left: number, top: number, right: number, bottom: number];
const WHOLE: Piece = [0, 0, 1, 1];

/** A box around its middle, with the same piece of a picture on each of its sides. `turn` is around y. */
function slab(at: V3, size: V3, cell: ObjectCell, piece = WHOLE, turn = 0): Shape {
  const shape: Shape = { places: [], lights: [], pictures: [], order: [] };
  const [u0, v0, u1, v1] = piece;
  for (const axis of [0, 1, 2]) {
    for (const sign of [1, -1]) {
      const first = shape.places.length / 3;
      const [a, b] = [(axis + 1) % 3, (axis + 2) % 3];
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        const place: V3 = [0, 0, 0];
        const light: V3 = [0, 0, 0];
        place[axis] = (size[axis]! / 2) * sign;
        place[a] = (size[a]! / 2) * x * sign;
        place[b] = (size[b]! / 2) * y;
        light[axis] = sign;
        // The long side of the piece goes along the long side of the box.
        const [along, over] = size[a]! > size[b]! ? [x, y] : [y, x];
        shape.places.push(...place);
        shape.lights.push(...light);
        shape.pictures.push(u0 + (u1 - u0) * (along / 2 + 0.5), v0 + (v1 - v0) * (over / 2 + 0.5));
      }
      shape.order.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const around = ([x, y, z]: V3): V3 => [x * c + z * s, y, z * c - x * s];
  const change = (place: V3): V3 => around(place).map((n, i) => n + at[i]!) as V3;
  return inCell(moved(shape, change, around), cell);
}

/** A flat thing on the floor, with its picture again and again, so its threads stay fine. */
function rug(wide: number, deep: number): Shape {
  const [across, along] = [3, 2];
  const tiles = Array.from({ length: across * along }, (_, i) => {
    const [x, z] = [(i % across) - (across - 1) / 2, Math.floor(i / across) - (along - 1) / 2];
    return slab(
      [(x * wide) / across, 0.0125, (z * deep) / along],
      [wide / across, 0.025, deep / along],
      "carpet",
    );
  });
  return together(...tiles);
}

/** A bin out of wooden slats around a dark drum, with a ring of metal on top. */
function bin(): Packed[] {
  const ring =
    (count: number) =>
    (radius: number, y: number, size: V3, cell: ObjectCell, piece?: Piece): Shape[] =>
      Array.from({ length: count }, (_, i) => {
        const turn = (i / count) * Math.PI * 2;
        const at: V3 = [Math.sin(turn) * radius, y, Math.cos(turn) * radius];
        return slab(at, size, cell, piece, turn);
      });
  const [around, roughly] = [ring(12), ring(6)];
  // Each slat has another part of the wood.
  const slats = around(0.29, 0.5, [0.128, 0.78, 0.022], "timber").map((slat, i) =>
    inTimber(slat, 0.42 + (i % 6) * 0.09),
  );
  return [
    {
      name: "bin",
      shape: together(
        ...slats,
        ...around(0.262, 0.5, [0.145, 0.8, 0.01], "supports", [0.3, 0.3, 0.6, 0.5]),
        ...around(0.29, 0.93, [0.165, 0.05, 0.05], "armrests", [0.35, 0.4, 0.55, 0.45]),
        ...around(0.29, 0.06, [0.165, 0.12, 0.03], "armrests", [0.35, 0.4, 0.55, 0.45]),
      ),
    },
    {
      name: "bin-far",
      shape: together(
        ...roughly(0.27, 0.46, [0.33, 0.9, 0.02], "timber"),
        ...roughly(0.28, 0.93, [0.34, 0.05, 0.04], "armrests", [0.35, 0.4, 0.55, 0.45]),
      ),
    },
  ];
}
/** Gives a slat a strip of the wood, which runs from the left to the right in its picture. */
function inTimber(slat: Shape, v: number): Shape {
  const strip = inCell(
    { places: [], lights: [], order: [], pictures: [0.02, v, 0.45, v + 0.07] },
    "timber",
  ).pictures as [number, number, number, number];
  const [us, vs] = [0, 1].map((c) => slat.pictures.filter((_, i) => i % 2 === c));
  const low = [Math.min(...us!), Math.min(...vs!)];
  const wide = [Math.max(...us!) - low[0]!, Math.max(...vs!) - low[1]!];
  return {
    ...slat,
    pictures: slat.pictures.map((value, i) => {
      const part = (value - low[i % 2]!) / wide[i % 2]!;
      return strip[i % 2]! + (strip[(i % 2) + 2]! - strip[i % 2]!) * part;
    }),
  };
}

/** A square box of concrete for a tree, and what grows in it. */
function planter(): Packed[] {
  const [wide, high, thick] = [1.9, 0.5, 0.13];
  const far = (wide - thick) / 2;
  const walls = [
    slab([0, high / 2 - 0.05, far], [wide, high + 0.1, thick], "concrete", [0, 0, 1, 0.34]),
    slab([0, high / 2 - 0.05, -far], [wide, high + 0.1, thick], "concrete", [0, 0.34, 1, 0.68]),
    slab(
      [far, high / 2 - 0.05, 0],
      [thick, high + 0.1, wide - thick * 2],
      "concrete",
      [0, 0.64, 1, 0.98],
    ),
    slab(
      [-far, high / 2 - 0.05, 0],
      [thick, high + 0.1, wide - thick * 2],
      "concrete",
      [0, 0.2, 1, 0.54],
    ),
  ];
  const inside = wide - thick * 2;
  return [
    { name: "planter", shape: together(...walls) },
    {
      name: "planter-cover",
      shape: slab([0, high - 0.12, 0], [inside, 0.1, inside], "white", [0.02, 0.96, 0.04, 0.98]),
    },
  ];
}

const small = (file: string, wide: number, high: number) =>
  sharp(file).resize(wide, high, { fit: "fill" }).removeAlpha().raw().toBuffer();

/**
 * The colours of a material, with what its other pictures know: dark where little light gets in, and light and shade
 * on its folds. So a picture of leather looks like leather without any more work for the graphics card.
 */
async function baked(
  base: string,
  cell: ObjectCell,
  { grey = false, bright = 1 }: { grey?: boolean; bright?: number } = {},
) {
  const [, , wide, high] = OBJECT_CELLS[cell];
  // The two libraries name their pictures in different ways.
  const maps = existsSync(`${base}_diff_1k.jpg`)
    ? { colour: "diff_1k", deep: "arm_1k", folds: "nor_gl_1k" }
    : { colour: "1K-JPG_Color", deep: "1K-JPG_AmbientOcclusion", folds: "1K-JPG_NormalGL" };
  const file = (name: keyof typeof maps) => `${base}_${maps[name]}.jpg`;
  const [colours, deep, folds] = await Promise.all([
    small(file("colour"), wide, high),
    existsSync(file("deep")) ? small(file("deep"), wide, high) : null,
    small(file("folds"), wide, high),
  ]);
  const out = Buffer.alloc(wide * high * 3);
  const light = [0.35, 0.5, 0.79];
  // Some files have no shade of their own, and say so with nothing but zeros.
  const hasDeep =
    deep && deep.reduce((sum, value, i) => sum + (i % 3 ? 0 : value), 0) / (wide * high) > 30;
  const shades = Array.from({ length: wide * high }, (_, i) => {
    const fold = [0, 1, 2].reduce((n, c) => n + (folds[i * 3 + c]! / 127.5 - 1) * light[c]!, 0);
    return (0.45 + 0.55 * (fold / light[2]!)) * (hasDeep ? 0.3 + 0.7 * (deep[i * 3]! / 255) : 1);
  });
  const lightAt = (i: number) =>
    ((colours[i * 3]! + colours[i * 3 + 1]! + colours[i * 3 + 2]!) / 3) * shades[i]!;
  // Between its parts a picture is empty. So its usual light is the one in the middle, not the average.
  const mean = shades.map((_, i) => lightAt(i)).sort((a, b) => a - b)[
    Math.floor(shades.length * 0.7)
  ]!;
  shades.forEach((shade, i) => {
    const rgb = [0, 1, 2].map((c) => colours[i * 3 + c]!);
    // A grey picture gets its colour from the skin, so it must be light.
    for (let c = 0; c < 3; c++) {
      const value = grey ? 176 + (lightAt(i) / mean - 1) * 60 : rgb[c]! * shade * bright;
      out[i * 3 + c] = Math.max(0, Math.min(255, Math.round(value)));
    }
  });
  return sharp(out, { raw: { width: wide, height: high, channels: 3 } })
    .png()
    .toBuffer();
}

/** One picture with the materials of all objects. Its lower left corner is white, for everything without a picture. */
export async function objectPicture(from: string): Promise<Buffer> {
  const model = (id: string, part = "") =>
    `${from}/polyhaven/models/${id}/textures/${id}${part && `_${part}`}`;
  const ground = (id: string) => `${from}/ambientcg/${id}/${id}`;
  const cells: Record<Exclude<ObjectCell, "white">, Buffer> = {
    leather: await baked(model("modern_arm_chair_01", "pillow"), "leather", { grey: true }),
    chair: await baked(model("modern_arm_chair_01", "legs"), "chair"),
    table: await baked(model("modern_coffee_table_01"), "table", { bright: 1.1 }),
    timber: await baked(model("modular_street_seating", "timber"), "timber", { bright: 1.15 }),
    armrests: await baked(model("modular_street_seating", "armrests"), "armrests", { bright: 1.4 }),
    supports: await baked(model("modular_street_seating", "supports"), "supports", { bright: 1.4 }),
    carpet: await baked(ground("Carpet016"), "carpet", { grey: true }),
    concrete: await baked(ground("Concrete034"), "concrete", { bright: 1.15 }),
  };
  return sharp({
    create: { ...OBJECT_PICTURE, channels: 3, background: "#ffffff" },
  })
    .composite(
      Object.entries(cells).map(([name, input]) => {
        const [left, top] = OBJECT_CELLS[name as ObjectCell];
        return { input, left, top };
      }),
    )
    .webp({ quality: 84 })
    .toBuffer();
}

/** Stores shapes in one small file. */
export function packShapes(shapes: Packed[]): Buffer {
  const chunks: Buffer[] = [];
  let length = 0;
  const bufferViews: object[] = [];
  const accessors: object[] = [];
  const add = (
    values: Float32Array | Int8Array | Uint16Array,
    info: object,
    { target, stride }: { target: number; stride?: number },
  ) => {
    const data = Buffer.from(values.buffer, values.byteOffset, values.byteLength);
    const rest = (4 - (data.length % 4)) % 4;
    bufferViews.push({
      buffer: 0,
      byteOffset: length,
      byteLength: data.length,
      target,
      ...(stride && { byteStride: stride }),
    });
    chunks.push(data, Buffer.alloc(rest));
    length += data.length + rest;
    accessors.push({ bufferView: bufferViews.length - 1, ...info });
    return accessors.length - 1;
  };
  const meshes = shapes.map(({ shape: { places, lights, pictures, order } }) => {
    const count = places.length / 3;
    const axis = [0, 1, 2].map((c) => places.filter((_, i) => i % 3 === c));
    const normal = new Int8Array(count * 4);
    lights.forEach((v, i) => (normal[Math.floor(i / 3) * 4 + (i % 3)] = Math.round(v * 127)));
    return {
      primitives: [
        {
          attributes: {
            POSITION: add(
              new Float32Array(places),
              {
                componentType: 5126,
                count,
                type: "VEC3",
                min: axis.map((all) => Math.min(...all)),
                max: axis.map((all) => Math.max(...all)),
              },
              { target: 34962 },
            ),
            NORMAL: add(
              normal,
              { componentType: 5120, normalized: true, count, type: "VEC3" },
              { target: 34962, stride: 4 },
            ),
            TEXCOORD_0: add(
              new Uint16Array(pictures.map((v) => Math.round(v * 65535))),
              { componentType: 5123, normalized: true, count, type: "VEC2" },
              { target: 34962 },
            ),
          },
          indices: add(
            new Uint16Array(order),
            { componentType: 5123, count: order.length, type: "SCALAR" },
            { target: 34963 },
          ),
        },
      ],
    };
  });
  const json = {
    asset: { version: "2.0", generator: "prs-land" },
    scene: 0,
    scenes: [{ nodes: shapes.map((_, i) => i) }],
    nodes: shapes.map(({ name }, mesh) => ({ name, mesh })),
    meshes,
    accessors,
    bufferViews,
    buffers: [{ byteLength: length }],
    extensionsUsed: ["KHR_mesh_quantization"],
    extensionsRequired: ["KHR_mesh_quantization"],
  };
  const text = Buffer.from(JSON.stringify(json));
  const padded = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, " ")]);
  const head = Buffer.alloc(12 + 8);
  head.write("glTF", 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + 8 + padded.length + 8 + length, 8);
  head.writeUInt32LE(padded.length, 12);
  head.write("JSON", 16);
  const body = Buffer.alloc(8);
  body.writeUInt32LE(length, 0);
  body.write("BIN\0", 4);
  return Buffer.concat([head, padded, body, ...chunks]);
}
