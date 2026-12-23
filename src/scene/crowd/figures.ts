import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DynamicDrawUsage,
  FloatType,
  InstancedBufferAttribute,
  InstancedMesh,
  RGBAFormat,
} from "three";
import { crowdShadow, crowdSurface, table } from "./surface";

export type Clip =
  "stand" | "talk" | "walk" | "stroll" | "run" | "sitDown" | "getUp" | "sit" | "sitTalk";
export type Clips = Record<Clip, { start: number; rows: number; seconds: number; ends: boolean }>;

type Numbers = { at: number; count: number };
type About = {
  bones: number;
  /** The largest number of a place, in metres. */
  reach: number;
  clips: Clips;
  /** For each kind of body the version for near, and then that for far. */
  shapes: Record<"places" | "lights" | "bones" | "order", Numbers>[];
  table: Numbers & { largest: number };
};

/** What one inhabitant looks like in one picture. */
export type Drawn = {
  /** Where it stands: the elements of a matrix. */
  place: ArrayLike<number>;
  body: Color;
  second: Color;
  pose: readonly [row: number, next: number, between: number, last: number];
  /** How far the last movement is over, the turn of its head, how much of it is there, and its light. */
  more: readonly [number, number, number, number];
  room: number;
};

/** One shape for many of them. */
function createMany(geometry: BufferGeometry, most: number) {
  const add = (name: string, size: number) => {
    const attribute = new InstancedBufferAttribute(new Float32Array(most * size), size);
    attribute.setUsage(DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
    return attribute;
  };
  const [pose, more, second, room] = [
    add("pose", 4),
    add("more", 4),
    add("second", 3),
    add("room", 1),
  ];
  const mesh = new InstancedMesh(geometry, crowdSurface, most);
  mesh.setColorAt(0, new Color());
  mesh.customDepthMaterial = crowdShadow;
  mesh.castShadow = mesh.receiveShadow = true;
  // They move away from the box of the shape, and who is out of sight is left out already.
  mesh.frustumCulled = false;
  mesh.count = 0;
  return {
    mesh,
    draw(all: readonly Drawn[]) {
      all.forEach((one, i) => {
        mesh.instanceMatrix.array.set(one.place, i * 16);
        mesh.setColorAt(i, one.body);
        one.second.toArray(second.array, i * 3);
        pose.array.set(one.pose, i * 4);
        more.array.set(one.more, i * 4);
        room.array[i] = one.room;
      });
      mesh.count = all.length;
      for (const attribute of [mesh.instanceMatrix, mesh.instanceColor!, pose, more, second, room])
        attribute.needsUpdate = true;
    },
    dispose() {
      mesh.dispose();
      geometry.dispose();
    },
  };
}
export type Many = ReturnType<typeof createMany>;

/** Reads the file with the figure: how it is made is written in `scripts/lib/people.ts`. */
export async function loadFigures(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} is missing`);
  const data = await response.arrayBuffer();
  const long = new DataView(data).getUint32(0, true);
  const about = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, long))) as About;
  const [start, { bones, clips }] = [4 + long, about];

  const { at, count, largest } = about.table;
  const rows = Float32Array.from(
    new Int16Array(data, start + at, count),
    (value) => (value / 32767) * largest,
  );
  const width = bones * 3;
  const moves = new DataTexture(rows, width, rows.length / 4 / width, RGBAFormat, FloatType);
  moves.needsUpdate = true;
  table.value = moves;

  const geometryOf = (shape: About["shapes"][number]) => {
    const geometry = new BufferGeometry();
    const { places, lights, bones, order } = shape;
    geometry.setAttribute(
      "position",
      new BufferAttribute(
        Float32Array.from(
          new Int16Array(data, start + places.at, places.count),
          (value) => (value / 32767) * about.reach,
        ),
        3,
      ),
    );
    geometry.setAttribute(
      "normal",
      new BufferAttribute(new Int8Array(data, start + lights.at, lights.count), 3, true),
    );
    geometry.setAttribute(
      "about",
      new BufferAttribute(new Uint8Array(data, start + bones.at, bones.count), 4),
    );
    geometry.setIndex(new BufferAttribute(new Uint16Array(data, start + order.at, order.count), 1));
    return geometry;
  };
  const shapes = about.shapes.map(geometryOf);
  const kinds = Array.from({ length: shapes.length / 2 }, (_, i) => ({
    near: shapes[i * 2]!,
    far: shapes[i * 2 + 1]!,
  }));
  return { clips, kinds, moves };
}
export type Figures = Awaited<ReturnType<typeof loadFigures>>;

/** The same with nothing in it, so the programs are ready before the first picture. */
export function warmCrowd() {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(9), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Int8Array(9), 3, true));
  geometry.setAttribute("about", new BufferAttribute(new Uint8Array(12), 4));
  geometry.setIndex([0, 1, 2]);
  const many = createMany(geometry, 1);
  many.mesh.count = 1;
  return many;
}

export { createMany };
