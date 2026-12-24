import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Box3, Raycaster, Vector3, type BufferGeometry, type Mesh } from "three";
import { describe, expect, it } from "vitest";
import { STREET_SIZES } from "@/city/kit/land";
import { PLANTS, VERSIONS, type Plant } from "@/scene/foliage/shapes";
import { exhibitTexts } from "@/content/exhibits/index";
import type { ShowOf } from "@/content/schema";
import { floats, type CarPart } from "@/scene/exhibits/car/parts";
import { DASH, STEERING } from "@/scene/car/seats";
import { CAR, CAR_SCALE } from "@/sim/car/body";
import { EYES } from "@/sim/car/cars";
import { simplify, type Shape } from "../../scripts/lib/simplify";
import { turned } from "../../scripts/lib/turned";

type V3 = [number, number, number];
const at = (all: number[], i: number) => all.slice(i * 3, i * 3 + 3) as V3;
const long = (a: V3) => Math.hypot(...a);

/** A ball around the x axis. */
const ball = (parts: number) =>
  turned(
    Array.from({ length: parts + 1 }, (_, i): [number, number] => {
      const angle = Math.PI * (1 - i / parts);
      return [Math.cos(angle), Math.sin(angle)];
    }),
    parts * 2,
    [0.5, 0.5],
  );

/** For each triangle its middle and where it looks. */
function trianglesOf({ places, order }: Shape) {
  return Array.from({ length: order.length / 3 }, (_, i) => {
    const [a, b, c] = [0, 1, 2].map((k) => at(places, order[i * 3 + k]!)) as [V3, V3, V3];
    const [u, w] = [b.map((n, k) => n - a[k]!), c.map((n, k) => n - a[k]!)] as [V3, V3];
    const normal: V3 = [
      u[1] * w[2] - u[2] * w[1],
      u[2] * w[0] - u[0] * w[2],
      u[0] * w[1] - u[1] * w[0],
    ];
    return { middle: a.map((n, k) => (n + b[k]! + c[k]!) / 3) as V3, normal };
  });
}
/** How often each edge is used, by the places of its ends. */
function edgesOf({ places, order }: Shape) {
  const edges = new Map<string, number>();
  const name = (i: number) =>
    at(places, i)
      .map((n) => n.toFixed(4).replace("-0.0000", "0.0000"))
      .join();
  for (let i = 0; i < order.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const key = [name(order[i + k]!), name(order[i + ((k + 1) % 3)]!)].sort().join("|");
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  return [...edges.values()];
}

describe("round things", () => {
  it("are closed and look outward", () => {
    const shape = ball(12);
    expect(edgesOf(shape).every((count) => count === 2)).toBe(true);
    for (const { middle, normal } of trianglesOf(shape)) {
      expect(middle.reduce((sum, n, k) => sum + n * normal[k]!, 0)).toBeGreaterThan(0);
    }
  });
});

describe("a lighter shape", () => {
  it("is still the same ball, without a hole and without a triangle turned inside out", () => {
    const whole = ball(24);
    const light = simplify(whole, 300);
    expect(whole.order.length / 3).toBeGreaterThan(2000);
    expect(light.order.length / 3).toBeLessThanOrEqual(300);
    expect(edgesOf(light).every((count) => count === 2)).toBe(true);
    for (const { middle, normal } of trianglesOf(light)) {
      expect(long(middle)).toBeGreaterThan(0.93);
      expect(middle.reduce((sum, n, k) => sum + n * normal[k]!, 0)).toBeGreaterThan(0);
    }
    for (let i = 0; i < light.places.length / 3; i++) {
      expect(long(at(light.places, i))).toBeCloseTo(1, 4);
      expect(long(at(light.lights, i))).toBeCloseTo(1, 1);
    }
  });

  it("keeps the edge of what is open and flat", () => {
    const sheet: Shape = { places: [], lights: [], pictures: [], order: [] };
    const count = 12;
    for (let j = 0; j <= count; j++) {
      for (let i = 0; i <= count; i++) {
        sheet.places.push(i / count, 0, j / count);
        sheet.lights.push(0, 1, 0);
        sheet.pictures.push(i / count, j / count);
        const a = j * (count + 1) + i;
        if (i < count && j < count)
          sheet.order.push(a, a + count + 1, a + 1, a + 1, a + count + 1, a + count + 2);
      }
    }
    const light = simplify(sheet, 10);
    expect(light.order.length / 3).toBeLessThanOrEqual(24);
    const area = trianglesOf(light).reduce((sum, { normal }) => sum + long(normal) / 2, 0);
    expect(area).toBeCloseTo(1, 5);
    for (let i = 0; i < light.places.length / 3; i++) {
      // The picture stays where it was.
      expect(light.pictures[i * 2]).toBeCloseTo(light.places[i * 3]!, 5);
      expect(light.pictures[i * 2 + 1]).toBeCloseTo(light.places[i * 3 + 2]!, 5);
    }
  });
});

const count = (shape: BufferGeometry) => shape.index!.count / 3;
const boxOf = (shape: BufferGeometry) =>
  new Box3().setFromBufferAttribute(shape.attributes.position as never);

describe("what grows", () => {
  const role = (name: string) =>
    name === "hedge" ? "hedge" : name.startsWith("laurel") ? "bush" : "tree";
  it.each(Object.keys(PLANTS) as Plant[])(
    "%s fits in its place and gets lighter with the distance",
    (name) => {
      const versions = VERSIONS.map((version) => PLANTS[name](version));
      const [near, middle, far] = versions.map(count) as [number, number, number];
      expect(near).toBeGreaterThan(middle);
      expect(middle).toBeGreaterThan(far);
      const size = STREET_SIZES[role(name)];
      for (const shape of versions) {
        for (const value of shape.attributes.position!.array)
          expect(Number.isFinite(value)).toBe(true);
        const box = boxOf(shape).getSize(new Vector3());
        // Some twigs look out of it.
        expect(boxOf(shape).max.y).toBeLessThan(size.height * 1.1 + 0.3);
        if (name !== "hedge") expect(Math.max(box.x, box.z)).toBeLessThan(size.width * 1.2);
        // From far away it is as high as from near, or it would jump.
        expect(boxOf(shape).max.y).toBeGreaterThan(boxOf(versions[0]!).max.y * 0.85);
      }
      for (const shape of versions) shape.dispose();
    },
  );
});

const fileOf = (name: string) => {
  const data = readFileSync(`public/assets/models/${name}`);
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
};

describe("the car in the file", () => {
  it("is as large as the car that drives, and its wheels stand straight", async () => {
    const { scene } = await new GLTFLoader().parseAsync(fileOf("car.glb"), "");
    scene.updateMatrixWorld(true);
    const parts = new Map<string, Box3>();
    scene.traverse((one) => {
      if ((one as Mesh).isMesh) parts.set(one.name, new Box3().setFromObject(one));
    });
    const body = parts.get("body")!;
    expect(body.max.z * CAR_SCALE).toBeLessThan(CAR.front + 0.05);
    expect(body.min.z * CAR_SCALE).toBeGreaterThan(CAR.rear - 0.05);
    // Its mirrors stand out.
    expect(body.max.x * CAR_SCALE).toBeLessThan(CAR.side + 0.14);
    for (const name of ["wheel", "wheel-far"]) {
      const { min, max } = parts.get(name)!;
      // A wheel that is steered in the file would be longer than high, and not even around its axis.
      expect(max.y - min.y).toBeCloseTo(max.z - min.z, 1);
      expect(max.x - min.x).toBeLessThan(0.35);
      expect(max.y * CAR_SCALE).toBeCloseTo(CAR.wheels.radius, 1);
    }
  });

  it("has an inside that fits into it, and room for the eyes of its driver", async () => {
    const { scene } = await new GLTFLoader().parseAsync(fileOf("car.glb"), "");
    scene.updateMatrixWorld(true);
    const [body, cabin, steering] = ["body", "cabin", "steering"].map((name) => {
      const mesh = scene.getObjectByName(name) as Mesh;
      return { mesh, box: new Box3().setFromObject(mesh) };
    });
    // The doors, which are parts of their own, make the car wider than its body is between them.
    expect(body!.box.containsBox(cabin!.box)).toBe(true);
    // Nobody pays for it but who sees it.
    expect(cabin!.mesh.geometry.index!.count / 3).toBeLessThan(42_000);

    // What the driver sees first straight ahead is far away: no part of the car hangs before their eyes.
    const eyes = new Vector3(EYES.x, EYES.y, EYES.z).divideScalar(CAR_SCALE);
    const { position } = cabin!.mesh.geometry.attributes;
    let nearest = Infinity;
    const point = new Vector3();
    for (let i = 0; i < position!.count; i++)
      nearest = Math.min(nearest, point.fromBufferAttribute(position!, i).distanceTo(eyes));
    expect(nearest).toBeGreaterThan(0.13);
    const ray = new Raycaster(eyes, new Vector3(0, 0, 1), 0, 1.6);
    for (const [x, y] of [
      [0, 0],
      [0, 0.12],
      [0.25, 0.05],
      [-0.6, 0.05],
      [0, -0.12],
    ] as const) {
      ray.ray.direction.set(x, y, 1).normalize();
      expect(ray.intersectObject(cabin!.mesh), `${x} ${y}`).toEqual([]);
    }

    // The wheel turns before the instruments, and its middle does not hide them.
    const { at, size } = DASH.cluster;
    expect(steering!.box.max.x).toBeCloseTo(STEERING.radius, 1);
    expect(at[2]).toBeGreaterThan(STEERING.at[2] + 0.05);
    expect(size[0] / 2).toBeLessThan(STEERING.radius);
    expect(at[0]).toBeCloseTo(STEERING.at[0]);
    ray.ray.direction
      .set(...at)
      .sub(eyes)
      .normalize();
    ray.far = eyes.distanceTo(new Vector3(...at)) - 0.01;
    expect(ray.intersectObject(cabin!.mesh)).toEqual([]);
  });
});

describe("the inhabitant in the file", () => {
  const data = fileOf("people.bin");
  const start = 4 + new DataView(data).getUint32(0, true);
  const about = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, start - 4)));
  const table = new Int16Array(data, start + about.table.at, about.table.count);
  const scale = about.table.largest / 32767;
  const width = about.bones * 12;

  /** The place of a point in one row of the table. */
  function pointIn(shape: number, point: number, row: number): V3 {
    const { places, bones } = about.shapes[shape];
    const small = new Int16Array(data, start + places.at + point * 6, 3);
    const own = [...small].map((value) => (value / 32767) * about.reach);
    const [a, b, share] = new Uint8Array(data, start + bones.at + point * 4, 3) as unknown as V3;
    const out: V3 = [0, 0, 0];
    for (const [bone, part] of [
      [a, share / 255],
      [b, 1 - share / 255],
    ] as const) {
      for (let k = 0; k < 3; k++) {
        const from = row * width + bone * 12 + k * 4;
        const [x, y, z, w] = table.subarray(from, from + 4) as unknown as [...V3, number];
        out[k]! += part * scale * (x * own[0]! + y * own[1]! + z * own[2]! + w);
      }
    }
    return out;
  }
  const lowest = (shape: number, row: number) => {
    let low = Infinity;
    for (let i = 0; i < about.shapes[shape].places.count / 3; i += 3)
      low = Math.min(low, pointIn(shape, i, row)[1]);
    return low;
  };

  it("has two bodies with two versions within their budget, and all of its movements", () => {
    const triangles = about.shapes.map(
      ({ order }: { order: { count: number } }) => order.count / 3,
    );
    expect(triangles).toHaveLength(4);
    for (const [i, many] of triangles.entries()) expect(many).toBeLessThan(i % 2 ? 1200 : 4600);
    expect(Object.keys(about.clips).sort()).toEqual(
      ["getUp", "run", "sit", "sitDown", "sitTalk", "stand", "stroll", "talk", "walk"].sort(),
    );
    const rows = Object.values(about.clips as Record<string, { rows: number }>).reduce(
      (sum, { rows }) => sum + rows,
      0,
    );
    expect(rows * width).toBe(about.table.count);
  });

  it("stands on the ground in every movement, also when it sits", () => {
    for (const [name, { start: first, rows }] of Object.entries(
      about.clips as Record<string, { start: number; rows: number }>,
    )) {
      for (const row of [first, first + Math.floor(rows / 2), first + rows - 1]) {
        for (const shape of [0, 2]) {
          expect(lowest(shape, row), name).toBeGreaterThan(-0.06);
          // Somebody who runs is in the air for a moment.
          expect(lowest(shape, row), name).toBeLessThan(name === "run" ? 0.3 : 0.06);
        }
      }
    }
  });

  it("goes round without a jump, and sits where it sat down", () => {
    const clips = about.clips as Record<string, { start: number; rows: number; ends: boolean }>;
    const far = (one: number, other: number) => {
      let most = 0;
      for (let i = 0; i < about.shapes[1].places.count / 3; i += 5) {
        const [a, b] = [pointIn(1, i, one), pointIn(1, i, other)];
        most = Math.max(most, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
      }
      return most;
    };
    for (const [name, { start: first, rows, ends }] of Object.entries(clips)) {
      if (ends) continue;
      const usual = Math.max(far(first, first + 1), far(first + 1, first + 2));
      expect(far(first + rows - 1, first), name).toBeLessThan(usual * 1.6 + 0.02);
    }
    const last = (name: string) => clips[name]!.start + clips[name]!.rows - 1;
    expect(far(last("sitDown"), clips.sit!.start)).toBeLessThan(0.05);
    expect(far(last("getUp"), clips.stand!.start)).toBeLessThan(0.05);
    expect(far(clips.sitDown!.start, clips.stand!.start)).toBeLessThan(0.05);
  });
});

describe("the car taken apart", () => {
  const show = exhibitTexts["f1.0.reception.car"]!.show as ShowOf<"object-with-callouts">;
  const names: Record<string, CarPart> = {
    "Arduino Uno": "arduino",
    "Motor driver, L298N": "driver",
    "Ultrasonic sensor, HC-SR04": "sensor",
    "Servo, SG90": "servo",
    Knob: "potentiometer",
    Breadboard: "breadboard",
    Battery: "battery",
  };

  it("has each name at its part", () => {
    for (const { title, at } of show.callouts) {
      const part = names[title];
      if (!part) continue;
      const [x, y, z] = floats(part);
      const far = Math.hypot(at[0] - x, at[1] - y, at[2] - z);
      expect(far, title).toBeLessThan(0.42);
    }
    expect(show.callouts.filter(({ title }) => names[title])).toHaveLength(7);
  });
});
