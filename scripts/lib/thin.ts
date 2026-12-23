// Makes a very dense model light, fast: from half a million triangles to some thousands in a few seconds.
//
// It works like `simplify.ts`, with two differences. It always takes the cheapest edge of all, from a heap, instead of
// going around in rounds. And it looks only at places: what a triangle is made of stays with the triangle, and each
// corner takes the light of the original model that fits its triangle best. So folds stay sharp and curves stay round.

import type { Shape } from "./simplify.ts";

/** Smaller than this, in metres, two points are one. */
const SAME = 1e-5;
/**
 * Each cost is an area times a squared distance, as if the surface were moved. A turn of the light by an angle counts like
 * a point that is that angle too high at the end of the edge, many times over: eyes see the light before the shape.
 */
const BEND = 12;
const DENT = 30;
/** What length costs, so that flat plates end in even triangles. */
const LONG = 1e-4;
/** How much more a border between two materials, or an open edge, weighs than a plate. */
const BORDER = 180;
/** So far a triangle may turn away from where it looked at first, as the cosine of the angle. */
const TURNS = 0.35;

/** From which point to which one, how old both were, and 1 if its dents are in its cost already. */
type Item = [from: number, to: number, ageFrom: number, ageTo: number, isSure: number];

/** Entries sorted by what they cost: the cheapest one is on top. */
function createHeap(size: number) {
  let costs = new Float64Array(size);
  let items = new Int32Array(size * 5);
  let count = 0;
  const swap = (a: number, b: number) => {
    const cost = costs[a]!;
    costs[a] = costs[b]!;
    costs[b] = cost;
    for (let k = 0; k < 5; k++) {
      const item = items[a * 5 + k]!;
      items[a * 5 + k] = items[b * 5 + k]!;
      items[b * 5 + k] = item;
    }
  };
  return {
    push(cost: number, item: Item) {
      if (count === costs.length) {
        const [moreCosts, moreItems] = [new Float64Array(count * 2), new Int32Array(count * 10)];
        moreCosts.set(costs);
        moreItems.set(items);
        [costs, items] = [moreCosts, moreItems];
      }
      let i = count++;
      costs[i] = cost;
      items.set(item, i * 5);
      while (i > 0) {
        const above = (i - 1) >> 1;
        if (costs[above]! <= costs[i]!) break;
        swap(i, above);
        i = above;
      }
    },
    pop(): { cost: number; item: Item } | null {
      if (!count) return null;
      const top = { cost: costs[0]!, item: [...items.subarray(0, 5)] as Item };
      swap(0, --count);
      let i = 0;
      for (;;) {
        const left = i * 2 + 1;
        if (left >= count) break;
        const next = left + 1 < count && costs[left + 1]! < costs[left]! ? left + 1 : left;
        if (costs[i]! <= costs[next]!) break;
        swap(i, next);
        i = next;
      }
      return top;
    },
  };
}

/** The same shape with about so many triangles. What a triangle is made of is the picture of its first corner. */
export function thin(shape: Shape, wanted: number): Shape {
  // Points at the same place become one. Each keeps all the lights that it had.
  const known = new Map<string, number>();
  const at: number[] = [];
  const lights: number[][] = [];
  const used = new Uint8Array(shape.places.length / 3);
  for (const point of shape.order) used[point] = 1;
  const names = Array.from(used, (isUsed, i) => {
    if (!isUsed) return -1;
    const [x, y, z] = [shape.places[i * 3]!, shape.places[i * 3 + 1]!, shape.places[i * 3 + 2]!];
    const key = `${Math.round(x / SAME)} ${Math.round(y / SAME)} ${Math.round(z / SAME)}`;
    let spot = known.get(key);
    if (spot === undefined) {
      spot = lights.push([]) - 1;
      at.push(x, y, z);
      known.set(key, spot);
    }
    const own = lights[spot]!;
    const [a, b, c] = [shape.lights[i * 3]!, shape.lights[i * 3 + 1]!, shape.lights[i * 3 + 2]!];
    let isNew = true;
    for (let k = 0; k < own.length; k += 3)
      if (own[k]! * a + own[k + 1]! * b + own[k + 2]! * c > 0.98) isNew = false;
    if (isNew) own.push(a, b, c);
    return spot;
  });
  const spots = lights.length;

  const corners: number[] = [];
  const made: number[] = [];
  for (let i = 0; i < shape.order.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => names[shape.order[i + k]!]!) as [number, number, number];
    if (a === b || b === c || c === a) continue;
    corners.push(a, b, c);
    made.push(shape.pictures[shape.order[i]! * 2]!);
  }
  const count = made.length;
  const alive = new Uint8Array(count).fill(1);
  const around: number[][] = Array.from({ length: spots }, () => []);
  for (let t = 0; t < count; t++) for (let k = 0; k < 3; k++) around[corners[t * 3 + k]!]!.push(t);

  /** The direction of a triangle, as long as twice its size. One corner can be thought at another place. */
  const normal = [0, 0, 0];
  function look(t: number, moved = -1, goal = -1) {
    const [a, b, c] = [0, 1, 2].map((k) => {
      const spot = corners[t * 3 + k]!;
      return (spot === moved ? goal : spot) * 3;
    }) as [number, number, number];
    const [ux, uy, uz] = [at[b]! - at[a]!, at[b + 1]! - at[a + 1]!, at[b + 2]! - at[a + 2]!];
    const [vx, vy, vz] = [at[c]! - at[a]!, at[c + 1]! - at[a + 1]!, at[c + 2]! - at[a + 2]!];
    normal[0] = uy * vz - uz * vy;
    normal[1] = uz * vx - ux * vz;
    normal[2] = ux * vy - uy * vx;
    return Math.hypot(normal[0], normal[1], normal[2]);
  }

  /** Where each triangle looked at first. In many small steps one could turn over, and none of them would show it. */
  const first = new Float32Array(count * 3);
  for (let t = 0; t < count; t++) {
    const long = look(t) || 1;
    for (let k = 0; k < 3; k++) first[t * 3 + k] = normal[k]! / long;
  }

  const planes = new Float64Array(spots * 10);
  function hold(spot: number, x: number, y: number, z: number, weight: number) {
    const p = spot * 3;
    const d = -(x * at[p]! + y * at[p + 1]! + z * at[p + 2]!);
    const row = [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d];
    for (let i = 0; i < 10; i++) planes[spot * 10 + i]! += row[i]! * weight;
  }
  for (let t = 0; t < count; t++) {
    const long = look(t) || 1;
    const [x, y, z] = normal.map((n) => n / long) as [number, number, number];
    for (let k = 0; k < 3; k++) hold(corners[t * 3 + k]!, x, y, z, long / 2);
  }

  // Open edges, and edges between two materials, keep their line.
  const edges = new Map<number, number>();
  const keyOf = (p: number, q: number) => (p < q ? p * spots + q : q * spots + p);
  for (let t = 0; t < count; t++) {
    for (let k = 0; k < 3; k++) {
      const key = keyOf(corners[t * 3 + k]!, corners[t * 3 + ((k + 1) % 3)]!);
      const other = edges.get(key);
      // One triangle: its number. Two of the same material: -1. Anything else is a border.
      edges.set(key, other === undefined ? t : other >= 0 && made[other] === made[t] ? -1 : -2);
    }
  }
  const border = new Uint8Array(spots);
  const isBorder = (p: number, q: number) => edges.get(keyOf(p, q)) !== -1;
  for (let t = 0; t < count; t++) {
    for (let k = 0; k < 3; k++) {
      const [p, q] = [corners[t * 3 + k]!, corners[t * 3 + ((k + 1) % 3)]!];
      if (!isBorder(p, q)) continue;
      border[p] = border[q] = 1;
      const long = look(t) || 1;
      const [nx, ny, nz] = normal.map((n) => n / long) as [number, number, number];
      const [ex, ey, ez] = [0, 1, 2].map((c) => at[q * 3 + c]! - at[p * 3 + c]!) as [
        number,
        number,
        number,
      ];
      const [x, y, z] = [ey * nz - ez * ny, ez * nx - ex * nz, ex * ny - ey * nx];
      const size = Math.hypot(x, y, z) || 1;
      for (const spot of [p, q]) hold(spot, x / size, y / size, z / size, size * size * BORDER);
    }
  }

  const age = new Int32Array(spots);
  const heap = createHeap(count * 4);
  const bendOf = (a: number, b: number) => {
    let most = -1;
    const [p, q] = [lights[a]!, lights[b]!];
    for (let i = 0; i < p.length; i += 3)
      for (let k = 0; k < q.length; k += 3)
        most = Math.max(most, p[i]! * q[k]! + p[i + 1]! * q[k + 1]! + p[i + 2]! * q[k + 2]!);
    return 1 - most;
  };
  function offer(from: number, to: number) {
    // The border of a material may only shrink along itself.
    if (border[from] && !(border[to] && isBorder(from, to))) return;
    const [x, y, z] = [at[to * 3]!, at[to * 3 + 1]!, at[to * 3 + 2]!];
    let cost = 0;
    for (const spot of [from, to]) {
      const q = spot * 10;
      cost +=
        planes[q]! * x * x +
        2 * planes[q + 1]! * x * y +
        2 * planes[q + 2]! * x * z +
        2 * planes[q + 3]! * x +
        planes[q + 4]! * y * y +
        2 * planes[q + 5]! * y * z +
        2 * planes[q + 6]! * y +
        planes[q + 7]! * z * z +
        2 * planes[q + 8]! * z +
        planes[q + 9]!;
    }
    const long =
      (x - at[from * 3]!) ** 2 + (y - at[from * 3 + 1]!) ** 2 + (z - at[from * 3 + 2]!) ** 2;
    cost = Math.max(0, cost) + long * long * (bendOf(from, to) * BEND + LONG);
    heap.push(cost, [from, to, age[from]!, age[to]!, 0]);
  }
  for (let t = 0; t < count; t++) {
    for (let k = 0; k < 3; k++) {
      const [p, q] = [corners[t * 3 + k]!, corners[t * 3 + ((k + 1) % 3)]!];
      offer(p, q);
      if (isBorder(p, q)) offer(q, p);
    }
  }

  /** How well a triangle fits to the light of its worst corner. `normal` has its direction. */
  function fitOf(t: number, long: number, moved = -1, goal = -1) {
    let worst = 1;
    for (let k = 0; k < 3; k++) {
      const spot = corners[t * 3 + k]!;
      const own = lights[spot === moved ? goal : spot]!;
      let best = -1;
      for (let i = 0; i < own.length; i += 3)
        best = Math.max(
          best,
          own[i]! * normal[0]! + own[i + 1]! * normal[1]! + own[i + 2]! * normal[2]!,
        );
      worst = Math.min(worst, best / (long || 1));
    }
    return worst;
  }

  let left = count;
  while (left > wanted) {
    const best = heap.pop();
    if (!best) break;
    const [from, to, ageFrom, ageTo, isSure] = best.item;
    if (age[from] !== ageFrom || age[to] !== ageTo) continue;
    const own = around[from]!.filter((t) => alive[t]);
    let dents = 0;
    const flips = own.some((t) => {
      if ([0, 1, 2].some((k) => corners[t * 3 + k] === to)) return false;
      const before = look(t);
      const [x, y, z] = normal as [number, number, number];
      const was = isSure ? 0 : fitOf(t, before);
      const after = look(t, from, to);
      if (x * normal[0]! + y * normal[1]! + z * normal[2]! <= 0.25 * before * after) return true;
      const [fx, fy, fz] = [first[t * 3]!, first[t * 3 + 1]!, first[t * 3 + 2]!];
      if (fx * normal[0]! + fy * normal[1]! + fz * normal[2]! <= TURNS * after) return true;
      if (!isSure) dents += Math.max(0, was - fitOf(t, after, from, to)) * after * after;
      return false;
    });
    if (flips) continue;
    // Its dents are counted only when its turn has come. If they are dear, it has to wait again.
    if (dents * DENT > best.cost) {
      heap.push(best.cost + dents * DENT, [from, to, ageFrom, ageTo, 1]);
      continue;
    }
    const near = new Set<number>();
    for (const t of own) {
      const three = [corners[t * 3]!, corners[t * 3 + 1]!, corners[t * 3 + 2]!];
      if (three.includes(to)) {
        alive[t] = 0;
        left--;
        continue;
      }
      for (let k = 0; k < 3; k++) {
        if (three[k] === from) corners[t * 3 + k] = to;
        else {
          near.add(three[k]!);
          // The edge has a new end, and stays what it was.
          const was = edges.get(keyOf(from, three[k]!));
          const is = keyOf(to, three[k]!);
          if (!edges.has(is) || was !== -1) edges.set(is, was ?? -1);
        }
      }
      around[to]!.push(t);
    }
    around[from] = [];
    around[to] = around[to]!.filter((t) => alive[t]);
    for (let i = 0; i < 10; i++) planes[to * 10 + i]! += planes[from * 10 + i]!;
    age[from]!++;
    age[to]!++;
    for (const t of around[to]!)
      for (let k = 0; k < 3; k++) if (corners[t * 3 + k] !== to) near.add(corners[t * 3 + k]!);
    for (const spot of near) {
      offer(spot, to);
      offer(to, spot);
    }
  }

  const out: Shape = { places: [], lights: [], pictures: [], order: [] };
  const points = new Map<string, number>();
  for (let t = 0; t < count; t++) {
    if (!alive[t]) continue;
    const long = look(t) || 1;
    const [x, y, z] = normal.map((n) => n / long) as [number, number, number];
    for (let k = 0; k < 3; k++) {
      const spot = corners[t * 3 + k]!;
      const own = lights[spot]!;
      let best = 0;
      let fits = -2;
      for (let i = 0; i < own.length; i += 3) {
        const fit = own[i]! * x + own[i + 1]! * y + own[i + 2]! * z;
        if (fit > fits) [best, fits] = [i, fit];
      }
      const key = `${spot} ${best} ${made[t]}`;
      let point = points.get(key);
      if (point === undefined) {
        point = out.places.length / 3;
        points.set(key, point);
        out.places.push(at[spot * 3]!, at[spot * 3 + 1]!, at[spot * 3 + 2]!);
        out.lights.push(own[best]!, own[best + 1]!, own[best + 2]!);
        out.pictures.push(made[t]!, 1);
      }
      out.order.push(point);
    }
  }
  return out;
}
