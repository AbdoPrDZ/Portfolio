import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import sharp from "sharp";

// Takes the parts of downloaded models that the site uses and packs them into one small GLB file.
// Only what these models need: no sparse data, no cameras, no morph targets with their own normals lost.

/* eslint-disable @typescript-eslint/no-explicit-any -- the JSON of a model file has no fixed type here */
type Json = Record<string, any>;

type Keys = { times: number[]; rows: number[][] };
export type Changes = (bone: string, path: string) => Keys | null;

export type Source = {
  /** A `.glb` or `.gltf` file. */
  file: string;
  /** Animations to keep: their name on the site, and that in the file. */
  animations?: Record<string, string>;
  /** Other keys for some bones of an animation, by its name on the site. */
  changes?: Record<string, Changes>;
  /** Only its skeleton and its movements. What people see on it is made by the site. */
  isBare?: boolean;
  /** What the model is called on the site. Without it the scene of the file is taken as it is. */
  name?: string;
  /** Turns the colours of its textures around the colour circle, in degrees. */
  hue?: number;
  /**
   * Puts the colours of its texture into its points and leaves the picture out. For models whose texture is only a
   * palette: then all of them can be drawn together, in one call.
   */
  painted?: boolean;
  /** Other colours for materials without a texture, by their name in the file. Only for painted models. */
  colours?: Record<string, string>;
};

const TYPES: Record<number, any> = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const SIZES: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export function openModel(file: string) {
  const data = readFileSync(file);
  if (file.endsWith(".glb")) {
    const length = data.readUInt32LE(12);
    const json = JSON.parse(data.subarray(20, 20 + length).toString()) as Json;
    return { json, buffers: [data.subarray(28 + length)] };
  }
  const json = JSON.parse(data.toString()) as Json;
  const buffers = json.buffers.map(({ uri }: Json) =>
    readFileSync(join(dirname(file), decodeURIComponent(uri))),
  );
  return { json, buffers };
}

/** The numbers of an accessor, one after another, whatever the layout of the file. */
export function readNumbers({ json, buffers }: { json: Json; buffers: Buffer[] }, index: number) {
  const { bufferView, byteOffset = 0, componentType, count, type } = json.accessors[index];
  const view = json.bufferViews[bufferView];
  const Type = TYPES[componentType];
  const size = SIZES[type]!;
  const stride = view.byteStride ?? size * Type.BYTES_PER_ELEMENT;
  const start = (view.byteOffset ?? 0) + byteOffset;
  const buffer = buffers[view.buffer]!;
  const values = new Type(count * size);
  for (let i = 0; i < count; i++) {
    const row = buffer.subarray(
      start + i * stride,
      start + i * stride + size * Type.BYTES_PER_ELEMENT,
    );
    values.set(new Type(new Uint8Array(row).buffer), i * size);
  }
  return { values, size, count, type, componentType } as {
    values: Float32Array;
    size: number;
    count: number;
    type: string;
    componentType: number;
  };
}

/** Leaves out every key that a straight line between its neighbours gives as well. */
export function thin(times: number[], rows: number[][], tolerance: number) {
  const same = (a: number[], b: number[]) =>
    a.every((value, i) => Math.abs(value - b[i]!) <= tolerance);
  if (rows.every((row) => same(row, rows[0]!))) return { times: [times[0]!], rows: [rows[0]!] };

  const kept = [0];
  for (let i = 2; i <= times.length; i++) {
    const from = kept.at(-1)!;
    const fits =
      i < times.length &&
      rows.slice(from + 1, i).every((row, offset) => {
        const at = (times[from + 1 + offset]! - times[from]!) / (times[i]! - times[from]!);
        return same(
          row,
          row.map((_, c) => rows[from]![c]! + (rows[i]![c]! - rows[from]![c]!) * at),
        );
      });
    if (!fits) kept.push(i - 1);
  }
  return { times: kept.map((i) => times[i]!), rows: kept.map((i) => rows[i]!) };
}

/** A colour value without the curve of a screen. */
const linear = (s: number) => (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4);

/** Packs several models into one file. Textures that are the same file are stored once. */
export async function pack(sources: Source[], textureSize = 512): Promise<Buffer> {
  const out: Json = {
    asset: { version: "2.0", generator: "prs-land" },
    scene: 0,
    scenes: [{ nodes: [] }],
    nodes: [],
    meshes: [],
    materials: [],
    accessors: [],
    bufferViews: [],
    buffers: [],
  };
  const chunks: Buffer[] = [];
  let length = 0;
  const extensions = new Set<string>();

  const store = (bytes: Uint8Array | Int8Array, target?: number, byteStride?: number) => {
    const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    out.bufferViews.push({
      buffer: 0,
      byteOffset: length,
      byteLength: data.length,
      ...(target && { target }),
      ...(byteStride && { byteStride }),
    });
    const padding = (4 - (data.length % 4)) % 4;
    chunks.push(data, Buffer.alloc(padding));
    length += data.length + padding;
    return out.bufferViews.length - 1;
  };
  const accessor = (
    values: any,
    componentType: number,
    type: string,
    extra: Json = {},
    target?: number,
  ) => {
    const count = values.length / SIZES[type]!;
    out.accessors.push({ bufferView: store(values, target), componentType, count, type, ...extra });
    return out.accessors.length - 1;
  };
  const limits = (values: ArrayLike<number>, size: number) => {
    const min = Array<number>(size).fill(Infinity);
    const max = Array<number>(size).fill(-Infinity);
    for (let i = 0; i < values.length; i++) {
      min[i % size] = Math.min(min[i % size]!, values[i]!);
      max[i % size] = Math.max(max[i % size]!, values[i]!);
    }
    return { min, max };
  };

  const textures = new Map<string, number>();
  const materials = new Map<string, number>();
  const timelines = new Map<string, number>();

  for (const source of sources) {
    const model = openModel(source.file);
    const { json } = model;
    const firstNode = out.nodes.length;

    const imageOf = (index: number) => {
      const image = json.images[json.textures[index].source];
      const file = image.uri
        ? join(dirname(source.file), decodeURIComponent(image.uri))
        : `${source.file}#${index}`;
      const view = json.bufferViews[image.bufferView];
      const data = () =>
        sharp(
          image.uri
            ? readFileSync(file)
            : model.buffers[0]!.subarray(view.byteOffset, view.byteOffset + view.byteLength),
        ).modulate({ hue: source.hue ?? 0 });
      return { key: `${file} ${source.hue ?? 0}`, data };
    };

    /** The colour of the texture at each point, as four whole numbers without the curve of a screen. */
    const paintOf = async (index: number, uv: ArrayLike<number>) => {
      const { data, info } = await imageOf(index)
        .data()
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const paint = new Uint16Array((uv.length / 2) * 4).fill(65535);
      const cell = (v: number, size: number) =>
        Math.min(size - 1, Math.floor((v - Math.floor(v)) * size));
      for (let i = 0; i < uv.length / 2; i++) {
        const [x, y] = [cell(uv[i * 2]!, info.width), cell(uv[i * 2 + 1]!, info.height)];
        for (let c = 0; c < 3; c++) {
          const value = data[(y * info.width + x) * info.channels + c]! / 255;
          paint[i * 4 + c] = Math.round(linear(value) * 65535);
        }
      }
      return paint;
    };

    /** One colour for every point of a part without a texture. */
    const plainPaint = ({ name, pbrMetallicRoughness: pbr = {} }: Json, count: number) => {
      const own = source.colours?.[name];
      const colour: number[] = own
        ? [1, 3, 5].map((at) => linear(parseInt(own.slice(at, at + 2), 16) / 255))
        : (pbr.baseColorFactor ?? [1, 1, 1]);
      const paint = new Uint16Array(count * 4).fill(65535);
      for (let i = 0; i < count; i++) {
        for (let c = 0; c < 3; c++) paint[i * 4 + c] = Math.round(colour[c]! * 65535);
      }
      return paint;
    };

    const textureOf = async (index: number) => {
      const { key, data } = imageOf(index);
      if (!textures.has(key)) {
        const webp = await data()
          .resize({ width: textureSize, withoutEnlargement: true })
          .webp({ quality: 90 })
          .toBuffer();
        out.images ??= [];
        out.textures ??= [];
        out.images.push({ bufferView: store(webp), mimeType: "image/webp" });
        out.textures.push({ extensions: { EXT_texture_webp: { source: out.images.length - 1 } } });
        extensions.add("EXT_texture_webp");
        textures.set(key, out.textures.length - 1);
      }
      return textures.get(key)!;
    };

    const materialOf = async (index: number) => {
      const { name, pbrMetallicRoughness: pbr = {}, doubleSided } = json.materials[index];
      const texture =
        !source.painted && pbr.baseColorTexture && (await textureOf(pbr.baseColorTexture.index));
      const material = {
        name: source.painted ? "painted" : name,
        ...(doubleSided && { doubleSided }),
        pbrMetallicRoughness: {
          ...(pbr.baseColorFactor && !source.painted && { baseColorFactor: pbr.baseColorFactor }),
          ...(typeof texture === "number" && { baseColorTexture: { index: texture } }),
          metallicFactor: 0,
          roughnessFactor: 0.8,
        },
      };
      const key = JSON.stringify(material);
      if (!materials.has(key)) materials.set(key, out.materials.push(material) - 1);
      return materials.get(key)!;
    };

    // Geometry, with smaller numbers where nobody sees the difference.
    const meshes: number[] = [];
    for (const mesh of source.isBare ? [] : (json.meshes ?? [])) {
      const primitives: Json[] = [];
      for (const primitive of mesh.primitives) {
        const picture = json.materials[primitive.material]?.pbrMetallicRoughness?.baseColorTexture;
        const textured = picture !== undefined;
        const attributes: Json = {};
        for (const [name, index] of Object.entries(
          primitive.attributes as Record<string, number>,
        )) {
          const { values, size, type, componentType } = readNumbers(model, index);
          if (name === "POSITION") {
            attributes[name] = accessor(values, 5126, type, limits(values, size), 34962);
          } else if (name === "NORMAL") {
            const small = new Int8Array((values.length / 3) * 4);
            values.forEach(
              (v, i) => (small[Math.floor(i / 3) * 4 + (i % 3)] = Math.round(v * 127)),
            );
            out.accessors.push({
              bufferView: store(small, 34962, 4),
              componentType: 5120,
              normalized: true,
              count: values.length / 3,
              type: "VEC3",
            });
            attributes[name] = out.accessors.length - 1;
            extensions.add("KHR_mesh_quantization");
          } else if (name === "WEIGHTS_0") {
            const small = new Uint8Array(values.length);
            for (let i = 0; i < values.length; i += 4) {
              const row = [...values.subarray(i, i + 4)];
              const sum = row.reduce((a, b) => a + b, 0) || 1;
              const whole = row.map((v) => Math.round((v / sum) * 255));
              // Together they must be exactly 1, or the figure shrinks a little.
              const largest = whole.indexOf(Math.max(...whole));
              whole[largest]! += 255 - whole.reduce((a, b) => a + b, 0);
              small.set(whole, i);
            }
            attributes[name] = accessor(small, 5121, type, { normalized: true }, 34962);
          } else if (name === "JOINTS_0") {
            attributes[name] = accessor(new Uint8Array(values), 5121, type, {}, 34962);
          } else if (name === "TEXCOORD_0" && textured && source.painted) {
            attributes.COLOR_0 = accessor(
              await paintOf(picture.index, values),
              5123,
              "VEC4",
              { normalized: true },
              34962,
            );
          } else if (name === "TEXCOORD_0" && textured) {
            attributes[name] = accessor(values, componentType, type, {}, 34962);
          } else if (name === "COLOR_0") {
            attributes[name] = accessor(
              values,
              componentType,
              type,
              { normalized: componentType !== 5126 },
              34962,
            );
          }
        }
        if (source.painted && !textured) {
          const { count } = json.accessors[primitive.attributes.POSITION];
          attributes.COLOR_0 = accessor(
            plainPaint(json.materials[primitive.material], count),
            5123,
            "VEC4",
            { normalized: true },
            34962,
          );
        }
        const packed: Json = { attributes };
        if (primitive.indices !== undefined) {
          const { values } = readNumbers(model, primitive.indices);
          const vertices = json.accessors[primitive.attributes.POSITION].count;
          packed.indices =
            vertices < 65536
              ? accessor(new Uint16Array(values), 5123, "SCALAR", {}, 34963)
              : accessor(new Uint32Array(values), 5125, "SCALAR", {}, 34963);
        }
        if (primitive.material !== undefined)
          packed.material = await materialOf(primitive.material);
        primitives.push(packed);
      }
      meshes.push(out.meshes.push({ name: mesh.name, primitives }) - 1);
    }

    const skins = (source.isBare ? [] : (json.skins ?? [])).map((skin: Json) => {
      const { values } = readNumbers(model, skin.inverseBindMatrices);
      out.skins ??= [];
      out.skins.push({
        joints: skin.joints.map((joint: number) => joint + firstNode),
        inverseBindMatrices: accessor(values, 5126, "MAT4"),
        ...(skin.skeleton !== undefined && { skeleton: skin.skeleton + firstNode }),
      });
      return out.skins.length - 1;
    });

    for (const node of json.nodes) {
      const { mesh, skin, children, ...rest } = node;
      // Cameras and notes of the modelling program are not needed.
      delete rest.camera;
      delete rest.extras;
      out.nodes.push({
        ...rest,
        ...(mesh !== undefined && !source.isBare && { mesh: meshes[mesh] }),
        ...(skin !== undefined && !source.isBare && { skin: skins[skin] }),
        ...(children && { children: children.map((child: number) => child + firstNode) }),
      });
    }
    const roots = json.scenes[json.scene ?? 0].nodes.map((node: number) => node + firstNode);
    if (source.name) {
      out.nodes.push({ name: source.name, children: roots });
      out.scenes[0].nodes.push(out.nodes.length - 1);
    } else out.scenes[0].nodes.push(...roots);

    for (const [to, from] of Object.entries(source.animations ?? {})) {
      const animation = json.animations.find(({ name }: Json) => name === from);
      if (!animation) throw new Error(`${source.file} has no animation "${from}"`);
      const packed: Json = { name: to, channels: [], samplers: [] };
      for (const { sampler, target } of animation.channels) {
        const { input, output } = animation.samplers[sampler];
        const { values, size } = readNumbers(model, output);
        const change = source.changes?.[to]?.(json.nodes[target.node].name, target.path);
        const times = change?.times ?? [...readNumbers(model, input).values];
        const rows =
          change?.rows ?? times.map((_, i) => [...values.subarray(i * size, (i + 1) * size)]);
        const rotation = target.path === "rotation";
        if (rotation) {
          // Two opposite numbers are the same turn. Kept on one side, a line between them is short.
          for (let i = 1; i < rows.length; i++) {
            const dot = rows[i]!.reduce((sum, v, c) => sum + v * rows[i - 1]![c]!, 0);
            if (dot < 0) rows[i] = rows[i]!.map((v) => -v);
          }
        }
        const small = thin(times, rows, rotation ? 0.0008 : 0.0004);

        // A track that never changes and repeats the pose of the model says nothing.
        const {
          translation = [0, 0, 0],
          rotation: turn = [0, 0, 0, 1],
          scale = [1, 1, 1],
        } = json.nodes[target.node];
        const rest = ({ translation, rotation: turn, scale } as Json)[target.path];
        if (
          small.times.length === 1 &&
          rest &&
          small.rows[0]!.every((v, i) => Math.abs(v - rest[i]) < 0.001)
        ) {
          continue;
        }

        const key = small.times.join();
        if (!timelines.has(key)) {
          const list = new Float32Array(small.times);
          timelines.set(key, accessor(list, 5126, "SCALAR", limits(list, 1)));
        }
        const flat = small.rows.flat();
        packed.samplers.push({
          input: timelines.get(key),
          output: rotation
            ? accessor(new Int16Array(flat.map((v) => Math.round(v * 32767))), 5122, "VEC4", {
                normalized: true,
              })
            : accessor(new Float32Array(flat), 5126, size === 1 ? "SCALAR" : "VEC3"),
          interpolation: "LINEAR",
        });
        packed.channels.push({
          sampler: packed.samplers.length - 1,
          target: { node: target.node + firstNode, path: target.path },
        });
      }
      out.animations ??= [];
      out.animations.push(packed);
    }
  }

  if (extensions.size) {
    out.extensionsUsed = [...extensions];
    out.extensionsRequired = [...extensions];
  }
  out.buffers.push({ byteLength: length });

  const text = Buffer.from(JSON.stringify(out));
  const json = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, " ")]);
  const header = Buffer.alloc(20);
  header.write("glTF", 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + json.length + length, 8);
  header.writeUInt32LE(json.length, 12);
  header.write("JSON", 16);
  const binary = Buffer.alloc(8);
  binary.writeUInt32LE(length, 0);
  binary.write("BIN\0", 4);
  return Buffer.concat([header, json, binary, ...chunks]);
}
