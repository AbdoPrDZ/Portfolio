// Makes a model lighter: it takes out the edges that nobody misses, one after another, until few triangles are left.
// The way of Garland and Heckbert: each point knows the planes of its triangles, and what moves it away from them costs.
// A point is always moved onto a neighbour, so its place in the picture and its light stay exact.

/** A shape in plain numbers: three for each place and light, two for the picture, three for each triangle. */
export type Shape = { places: number[]; lights: number[]; pictures: number[]; order: number[] };

type V3 = [number, number, number];
const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => {
  const long = Math.hypot(...a) || 1;
  return [a[0] / long, a[1] / long, a[2] / long];
};

/** The sum of the distances to some planes, squared, as ten numbers. */
type Planes = Float64Array;
function addPlane(to: Planes, n: V3, through: V3, weight: number) {
  const d = -dot(n, through);
  const [a, b, c] = n;
  const row = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d];
  for (let i = 0; i < 10; i++) to[i]! += row[i]! * weight;
}
const costAt = (q: Planes, [x, y, z]: V3) =>
  q[0]! * x * x +
  2 * q[1]! * x * y +
  2 * q[2]! * x * z +
  2 * q[3]! * x +
  q[4]! * y * y +
  2 * q[5]! * y * z +
  2 * q[6]! * y +
  q[7]! * z * z +
  2 * q[8]! * z +
  q[9]!;

/** The points that are the same in everything become one. */
function welded(shape: Shape) {
  const known = new Map<string, number>();
  const spots = new Map<string, number>();
  const points: { at: V3; light: V3; uv: [number, number]; spot: number }[] = [];
  const names = Array.from({ length: shape.places.length / 3 }, (_, i) => {
    const at = shape.places.slice(i * 3, i * 3 + 3) as V3;
    const light = shape.lights.slice(i * 3, i * 3 + 3) as V3;
    const uv = shape.pictures.slice(i * 2, i * 2 + 2) as [number, number];
    const place = at.map((n) => Math.round(n * 1e5)).join();
    const key = `${place} ${uv.map((n) => Math.round(n * 4096)).join()} ${light.map((n) => Math.round(n * 6)).join()}`;
    let point = known.get(key);
    if (point === undefined) {
      const spot = spots.get(place) ?? spots.size;
      spots.set(place, spot);
      point = points.push({ at, light, uv, spot }) - 1;
      known.set(key, point);
    }
    return point;
  });
  const corners = shape.order.map((i) => names[i]!);
  const triangles: V3[] = [];
  for (let i = 0; i < corners.length; i += 3) {
    const one = corners.slice(i, i + 3) as V3;
    if (new Set(one.map((point) => points[point]!.spot)).size === 3) triangles.push(one);
  }
  return { points, triangles, spots: spots.size };
}

/** Two triangles with less than this between their directions, as a cosine, meet in a fold: about 25 degrees. */
const FOLDED = 0.9;

/**
 * The same shape with about so many triangles, or a few more if it cannot do without them. With a higher `hold` its
 * open edges and its folds keep their line better: for a model of many plates, whose gaps are seen.
 */
export function simplify(shape: Shape, wanted: number, hold = 1): Shape {
  const { points, triangles: all, spots } = welded(shape);
  let triangles = all;
  const spotOf = (point: number) => points[point]!.spot;
  const at = (point: number) => points[point]!.at;
  const planes = Array.from({ length: spots }, () => new Float64Array(10));

  const edgesOf = () => {
    const edges = new Map<string, { sides: [number, number, V3][] }>();
    for (const triangle of triangles) {
      for (let k = 0; k < 3; k++) {
        const [a, b] = [triangle[k]!, triangle[(k + 1) % 3]!];
        const [p, q] = [spotOf(a), spotOf(b)];
        const key = p < q ? `${p} ${q}` : `${q} ${p}`;
        const edge = edges.get(key) ?? { sides: [] };
        edge.sides.push(p < q ? [a, b, triangle] : [b, a, triangle]);
        edges.set(key, edge);
      }
    }
    return edges;
  };
  const normalOf = ([a, b, c]: V3) => cross(minus(at(b), at(a)), minus(at(c), at(a)));

  for (const triangle of triangles) {
    const normal = normalOf(triangle);
    const area = Math.hypot(...normal) / 2;
    for (const point of triangle) addPlane(planes[spotOf(point)]!, unit(normal), at(point), area);
  }
  // Open edges, and edges where the picture is torn, hold on to their line.
  for (const { sides } of edgesOf().values()) {
    const [first, second] = sides;
    const isOpen = sides.length !== 2;
    const isTorn = !isOpen && (first![0] !== second![0] || first![1] !== second![1]);
    // The rim of a plate is so narrow that its own planes weigh nothing: without help the fold becomes a saw.
    const isFold =
      hold > 1 && !isOpen && dot(unit(normalOf(first![2])), unit(normalOf(second![2]))) < FOLDED;
    if (!isOpen && !isTorn && !isFold) continue;
    for (const [a, b, triangle] of sides) {
      const along = minus(at(b), at(a));
      const upright = unit(cross(along, normalOf(triangle)));
      const weight = dot(along, along) * (isOpen || isFold ? 6 * hold : 1.5);
      for (const point of [a, b]) addPlane(planes[spotOf(point)]!, upright, at(point), weight);
    }
  }

  for (let round = 0; round < 80 && triangles.length > wanted; round++) {
    const edges = edgesOf();
    const around = Array.from({ length: spots }, () => [] as V3[]);
    for (const triangle of triangles) {
      for (const point of triangle) around[spotOf(point)]!.push(triangle);
    }
    const open = new Set<number>();
    const odd = new Set<number>();
    for (const [key, { sides }] of edges) {
      const ends = key.split(" ").map(Number);
      if (sides.length === 1) for (const end of ends) open.add(end);
      if (sides.length > 2) for (const end of ends) odd.add(end);
    }

    type Move = { from: number; to: number; names: Map<number, number>; cost: number };
    const moves: Move[] = [];
    for (const [key, { sides }] of edges) {
      const [p, q] = key.split(" ").map(Number) as [number, number];
      for (const [from, to, swap] of [
        [p, q, false],
        [q, p, true],
      ] as const) {
        if (odd.has(from) || (open.has(from) && sides.length !== 1)) continue;
        // Every name of the point must find its new name along this edge, or the picture would tear.
        const names = new Map<number, number>();
        for (const [a, b] of sides) names.set(swap ? b : a, swap ? a : b);
        const own = new Set(around[from]!.flatMap((t) => t.filter((c) => spotOf(c) === from)));
        if ([...own].some((name) => !names.has(name))) continue;
        const [first] = names;
        const target = at(first![1]);
        const long = Math.hypot(...minus(at(first![0]), target));
        const bend = Math.max(
          ...[...names].map(([a, b]) => 1 - dot(points[a]!.light, points[b]!.light)),
        );
        const cost =
          Math.max(0, costAt(planes[from]!, target) + costAt(planes[to]!, target)) +
          bend * long * long * 0.02 +
          long * long * 1e-6;
        moves.push({ from, to, names, cost });
      }
    }
    moves.sort((a, b) => a.cost - b.cost);

    const touched = new Set<number>();
    const renamed = new Map<number, number>();
    let left = triangles.length;
    const most = Math.max(8, moves.length / 12);
    let done = 0;
    for (const { from, to, names } of moves) {
      if (left <= wanted || done > most) break;
      if (touched.has(from) || touched.has(to)) continue;
      const near = around[from]!;
      const [[, end]] = names as unknown as [[number, number]];
      const goal = at(end);
      const flips = near.some((triangle) => {
        if (triangle.some((point) => spotOf(point) === to)) return false;
        const before = normalOf(triangle);
        const moved = triangle.map((point) => (spotOf(point) === from ? goal : at(point)));
        const after = cross(minus(moved[1]!, moved[0]!), minus(moved[2]!, moved[0]!));
        return dot(before, after) <= 0.25 * Math.hypot(...before) * Math.hypot(...after);
      });
      if (flips) continue;
      for (const triangle of [...near, ...around[to]!]) {
        for (const point of triangle) touched.add(spotOf(point));
      }
      for (const [a, b] of names) renamed.set(a, b);
      for (let i = 0; i < 10; i++) planes[to]![i]! += planes[from]![i]!;
      left -= near.filter((t) => t.some((point) => spotOf(point) === to)).length;
      done++;
    }
    if (!done) break;
    triangles = triangles
      .map((triangle) => triangle.map((point) => renamed.get(point) ?? point) as V3)
      .filter((triangle) => new Set(triangle.map(spotOf)).size === 3);
  }

  const used = new Map<number, number>();
  const out: Shape = { places: [], lights: [], pictures: [], order: [] };
  for (const point of triangles.flat()) {
    if (!used.has(point)) {
      used.set(point, used.size);
      out.places.push(...at(point));
      out.lights.push(...points[point]!.light);
      out.pictures.push(...points[point]!.uv);
    }
    out.order.push(used.get(point)!);
  }
  return out;
}
