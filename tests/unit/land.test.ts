import { buildings } from "@/city/data/buildings/index";
import { city } from "@/city/data/city";
import { districts } from "@/city/data/districts";
import { land } from "@/city/data/land";
import { plaza } from "@/city/data/plaza";
import { isAtSeaRoad, roomInside, SEA_ROAD, shoreline } from "@/city/kit/coast";
import { flatRect, frame, scatter } from "@/city/kit/flat";
import { STREET_SIZES, type Place } from "@/city/kit/land";
import { ground, heightAt, waterAt } from "@/city/kit/terrain";
import { EDGE_OF, HEDGE_STOPS, landOf, landSolids, WAY } from "@/city/kit/streets";
import { marksOn, wayTo } from "@/city/kit/ways";
import {
  avenueBox,
  buildingBox,
  distanceTo,
  entrance,
  onward,
  squareBox,
  type Point,
} from "@/city/plan";
import { cityLevel } from "@/sim/levels/city";
import { floorAt } from "@/sim/player/walker";
import { headingTo, vec } from "@/sim/space";
import { describe, expect, it } from "vitest";
import { feet, hold, play } from "../support/play";

const open = buildings.filter((building) => building.open);

/** Whether a place is inside a piece without hollow corners, with a little room at its edges. */
function isIn([x, y]: Point, piece: Point[], room = 1e-6) {
  let side = 0;
  return piece.every(([ax, ay], i) => {
    const [bx, by] = piece[(i + 1) % piece.length]!;
    const long = Math.hypot(bx - ax, by - ay);
    if (long < 1e-9) return true;
    const turn = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / long;
    if (Math.abs(turn) < room) return true;
    if (side === 0) side = Math.sign(turn);
    return Math.sign(turn) === side;
  });
}
const piecesOf = (places: Place[]) =>
  places.flatMap(({ id, paving }) =>
    paving.flatMap(({ of, pieces }) =>
      pieces.map((piece) => {
        const [xs, ys] = [piece.map(([x]) => x), piece.map(([, y]) => y)];
        return {
          id: `${id} ${of}`,
          piece,
          box: [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] as const,
        };
      }),
    ),
  );
type Piece = ReturnType<typeof piecesOf>[number];
const under = (all: Piece[], at: Point, room?: number) =>
  all.filter(
    ({ piece, box: [x0, x1, y0, y1] }) =>
      at[0] >= x0 - 0.01 &&
      at[0] <= x1 + 0.01 &&
      at[1] >= y0 - 0.01 &&
      at[1] <= y1 + 0.01 &&
      isIn(at, piece, room),
  );

describe.each([
  ["the city as it stands", open],
  ["the city with all buildings", buildings],
])("the ground of %s", (_, standing) => {
  const places = landOf({ city, districts, buildings: standing });
  const pieces = piecesOf(places);
  const random = scatter(1);
  const spots = [
    ...Array.from({ length: 60_000 }, (): Point => {
      const r = Math.sqrt(random()) * 270;
      const angle = random() * Math.PI * 2;
      return [Math.cos(angle) * r, Math.sin(angle) * r];
    }),
    // The road to the sea, and where it ends.
    ...Array.from({ length: 30_000 }, (): Point => [
      (random() - 0.5) * 120,
      -SEA_ROAD.from + 14 - random() * (SEA_ROAD.to - SEA_ROAD.from + 62),
    ]),
  ];

  it("has no two pieces in the same place", () => {
    const double = spots.flatMap((at) => {
      const here = pieces.filter(
        ({ piece, box: [x0, x1, y0, y1] }) =>
          at[0] > x0 && at[0] < x1 && at[1] > y0 && at[1] < y1 && isIn(at, piece),
      );
      return here.length > 1 ? [`${at.map((n) => n.toFixed(2))}: ${here.map(({ id }) => id)}`] : [];
    });
    expect(double).toEqual([]);
  });

  it("has no hole in the plaza, the streets, the squares and the ring road, and none on the way to the sea", () => {
    const boxes = districts.flatMap((one) =>
      [squareBox(one), avenueBox(one, city)].flatMap((box) => box ?? []),
    );
    const isPublic = (at: Point) => {
      const far = Math.hypot(...at);
      return (
        (far > plaza.fountain.radius && far < city.plaza.radius - 0.02) ||
        Math.abs(far - city.ring.radius) < city.ring.width / 2 - 0.02 ||
        boxes.some((box) => distanceTo(box, at) === 0) ||
        (isAtSeaRoad(at, -0.02) && Math.hypot(...at) > SEA_ROAD.from + 0.02)
      );
    };
    // Round edges have straight sides: up to 3 cm are missing at the outside of a ring.
    const holes = spots.filter((at) => isPublic(at) && under(pieces, at, 0.09).length === 0);
    expect(holes.map((at) => at.map((n) => n.toFixed(2)).join(" "))).toEqual([]);
  });

  it("keeps the way to every square and through it free", () => {
    for (const district of districts.filter(({ square }) => square)) {
      const [fx, fy] = onward(district);
      const end = Math.hypot(...district.position) + district.square!.depth / 2;
      const inTheWay = places.flatMap(({ objects }) =>
        objects.filter(({ role, at, heading, size = 1 }) => {
          if (role === "basin") return false;
          const [x, y] = [at.x, -at.z];
          const [along, across] = [x * fx + y * fy, Math.abs(x * fy - y * fx)];
          const { width, depth, stops } = STREET_SIZES[role];
          // How far it reaches across the street: with its side, its front, or both.
          const front = Math.abs(Math.sin(heading) * fy + Math.cos(heading) * fx);
          const side = Math.sqrt(1 - Math.min(1, front) ** 2);
          const half = stops
            ? (stops.width * size * Math.SQRT2) / 2
            : (front * depth + side * width) / 2;
          return along > 12 && along < end && across - half < WAY - 0.4;
        }),
      );
      expect(inTheWay).toEqual([]);
    }
  });

  it("puts no tree on a street or in a building", () => {
    for (const { id, objects } of places) {
      if (!id.startsWith("field")) continue;
      for (const { role, at } of objects) {
        if (role === "hedge") continue;
        const spot: Point = [at.x, -at.z];
        for (const building of standing) {
          const district = districts.find((one) => one.id === building.id[0])!;
          expect(distanceTo(buildingBox(building, district), spot)).toBeGreaterThan(3);
        }
        const [first] = under(pieces, spot);
        expect(first?.id, `${role} at ${spot}`).toBeUndefined();
      }
    }
  });
});

describe("the lines on the ground", () => {
  const places = landOf({ city, districts, buildings });
  const lines = piecesOf(places).filter(({ id }) => id.endsWith(" line"));
  /** Over the ring road there are stripes instead of a line. */
  const crossings = districts
    .filter(({ square }) => square)
    .map((district) => {
      const at = frame([0, 0], onward(district));
      const half = city.ring.width / 2;
      const [near, far] = [city.ring.radius - half, city.ring.radius + half];
      return flatRect(at, { x0: -0.3, x1: 0.3, z0: near, z1: far });
    });
  const pieces = [...lines.map(({ piece }) => piece), ...crossings];
  const touch = (a: Point[], b: Point[]) =>
    a.some((corner) => isIn(corner, b, 0.03)) || b.some((corner) => isIn(corner, a, 0.03));

  it("lead from the plaza to the door of every building", () => {
    const reached = new Set<Point[]>();
    const next = pieces.filter((piece) => piece.some((at) => Math.hypot(...at) < 20.1));
    while (next.length) {
      const piece = next.pop()!;
      if (reached.has(piece)) continue;
      reached.add(piece);
      next.push(...pieces.filter((other) => !reached.has(other) && touch(piece, other)));
    }
    const lost = buildings.filter((building) => {
      const box = buildingBox(
        building,
        districts.find(({ id }) => id === building.id[0])!,
      );
      const [x, y] = entrance(box);
      const at: Point = [x + box.front[0] * 0.5, y + box.front[1] * 0.5];
      return ![...reached].some((piece) => isIn(at, piece));
    });
    expect(lost.map(({ id }) => id)).toEqual([]);
  });

  it("are lit all the way from the pavilion to the landmark of each district", () => {
    for (const district of districts.filter(({ square }) => square)) {
      const way = wayTo(district, districts, buildings);
      const landmark = buildings.find(({ id }) => id === district.landmark)!;
      const pavilion = buildings.find(({ id }) => id === "p1")!;
      expect(way[0]).toEqual(entrance(buildingBox(pavilion, districts[0]!)));
      expect(way.at(-1)).toEqual(entrance(buildingBox(landmark, district)));
      const marks = marksOn(way);
      expect(marks.length).toBeGreaterThan(40);
      marks.slice(1).forEach(({ at, far }, i) => {
        const last = marks[i]!;
        expect(far - last.far).toBeCloseTo(3);
        expect(Math.hypot(at.x - last.at.x, at.z - last.at.z)).toBeGreaterThan(2);
      });
      // On a line everywhere, but for the inner circle and the crossing.
      const beside = marks.filter(
        ({ at }) =>
          Math.hypot(at.x, at.z) > 21 && !pieces.some((piece) => isIn([at.x, -at.z], piece)),
      );
      expect(beside).toEqual([]);
    }
  });
});

describe("the skyline", () => {
  const blocks = landOf({ city, districts, buildings }).flatMap(({ blocks = [] }) => blocks);

  it("stands far behind the hedge", () => {
    for (const { at, size } of blocks) {
      const far = Math.hypot(at.x, at.z);
      expect(far - Math.hypot(size.x, size.z) / 2).toBeGreaterThan(EDGE_OF(city) + 60);
    }
  });

  it("leaves no direction without buildings, mountains or the sea", () => {
    const parts = 36;
    const partOf = (x: number, y: number) =>
      Math.floor(((Math.atan2(y, x) / Math.PI + 1) / 2) * parts) % parts;
    const seen = new Set(blocks.map(({ at }) => partOf(at.x, -at.z)));
    for (let i = 0; i < 720; i++) {
      const angle = (i / 720) * Math.PI * 2;
      const [x, y] = [Math.cos(angle) * 420, Math.sin(angle) * 420];
      if (heightAt([x, y]) > 10 || waterAt([x * 1.43, y * 1.43]) > 1) seen.add(partOf(x, y));
    }
    expect(seen.size).toBe(parts);
  });

  it("is the same every time", () => {
    const again = landOf({ city, districts, buildings }).flatMap(({ blocks = [] }) => blocks);
    expect(again).toEqual(blocks);
  });
});

describe("the ground under the feet", () => {
  it("carries everybody to the millimetre, everywhere", { timeout: 60_000 }, async () => {
    const game = await play(cityLevel(() => false));
    const above = () => {
      const { x, y, z } = feet(game);
      // The ground, or the water where somebody swims.
      return y - floorAt(ground, x, z);
    };
    let worst = 0;
    for (let i = 0; i < 14; i++) {
      const at = vec(Math.sin(i * 2.4) * i * 18, 0.02, Math.cos(i * 2.4) * i * 18 + 8);
      game.teleport({ at, heading: i });
      hold(game, {}, 0.3);
      hold(game, { x: 0.3, y: 1, run: i % 2 === 0 }, 3, () => {
        // Some stand on a bench or a stone for a moment, and some jump.
        const { x, y, z } = feet(game);
        const under = ([dx, dz]: number[]) =>
          game.world.surface(vec(x + dx!, y + 0.3, z + dz!), 0.6) !== null;
        const reach = 0.12;
        const onSomething = [
          [0, 0],
          [reach, 0],
          [-reach, 0],
          [0, reach],
          [0, -reach],
        ].some(under);
        if (!onSomething && game.player.grounded) worst = Math.max(worst, Math.abs(above()));
      });
    }
    expect(worst).toBeLessThan(0.001);
  });
});

describe("the edge of the city", () => {
  /** Metres to both sides of the middle: here the border goes on beside the road to the sea. */
  const SIDE = land.sea.border.half + 2;

  it(
    "goes on to the sea and into the water, and stops everybody there too",
    {
      timeout: 60_000,
    },
    async () => {
      const game = await play(cityLevel(() => false));
      const { half, end } = land.sea.border;
      const tries: { from: Point; to: Point }[] = [
        ...[-1, 1].flatMap((side) =>
          Array.from({ length: 21 }, (_, i): { from: Point; to: Point } => {
            const y = -262 - i * 12.8;
            return { from: [side * (half - 3), y], to: [side * 400, y] };
          }),
        ),
        ...[-80, -30, 25, 86].map((x): { from: Point; to: Point } => ({
          from: [x, end + 4],
          to: [x, -900],
        })),
      ];
      let swam = 0;
      for (const { from, to } of tries) {
        const start = vec(from[0], heightAt(from) + 0.02, -from[1]);
        game.teleport({ at: start, heading: headingTo(start, vec(to[0], 0, -to[1])) });
        for (const x of [0, 0.7, -0.7]) {
          hold(game, { x, y: 1, run: true, jump: true }, 1.2, () => {
            const at = feet(game);
            expect(roomInside([at.x, -at.z]), `from ${from}`).toBeGreaterThan(-3);
            expect(at.y - heightAt([at.x, -at.z])).toBeGreaterThan(-0.01);
            if (waterAt([at.x, -at.z]) > 1.5) swam++;
          });
        }
      }
      expect(swam).toBeGreaterThan(100);
      expect(shoreline(0)).toBeGreaterThan(end + 50);
    },
  );

  it("stops everybody, in every direction, on solid ground", { timeout: 60_000 }, async () => {
    const level = cityLevel(() => false);
    const game = await play(level);
    const edge = EDGE_OF(city);
    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 2 + 0.03;
      // Here the way to the sea is open.
      if (Math.sin(angle) > 0 && Math.abs(Math.cos(angle)) * edge < SIDE + 6) continue;
      const start = vec(Math.cos(angle) * (edge - 5), 0.02, Math.sin(angle) * (edge - 5));
      const out = vec(start.x * 2, 0, start.z * 2);
      game.teleport({ at: start, heading: headingTo(start, out) });
      let lowest = 0;
      // Running and jumping along it as well as straight at it.
      for (const x of [0, 0.7, -0.7]) {
        hold(game, { x, y: 1, run: true, jump: true }, 1.2, () => {
          const { x, y, z } = feet(game);
          lowest = Math.min(lowest, y - heightAt([x, -z]));
        });
      }
      const { x, z } = feet(game);
      expect(Math.hypot(x, z)).toBeLessThan(edge + 0.2);
      expect(Math.hypot(x, z)).toBeGreaterThan(edge - 9);
      expect(lowest).toBeGreaterThan(-0.01);
    }
  });

  it("is closed: neighbours in the hedge overlap", () => {
    const places = landOf({ city, districts, buildings: [] });
    const hedges = landSolids(places).filter(({ size }) => size.y === HEDGE_STOPS);
    const turned = hedges
      .map(({ at, size }) => ({ angle: Math.atan2(at.z, at.x), long: size.x, at }))
      .sort((a, b) => a.angle - b.angle);
    let open = 0;
    turned.forEach(({ long, at }, i) => {
      const next = turned[(i + 1) % turned.length]!;
      // Between the two ends at the beach is the sea. There rocks go on, and in the water it is not seen.
      if (at.z > 380 && next.at.z > 380 && at.x * next.at.x < 0) {
        open++;
        return;
      }
      expect(Math.hypot(at.x - next.at.x, at.z - next.at.z)).toBeLessThan((long + next.long) / 2);
    });
    expect(open).toBe(1);
  });
});
