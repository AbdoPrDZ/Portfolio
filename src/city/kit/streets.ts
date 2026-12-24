import { planHeading, toWorld, vec, type Vec3 } from "../../sim/space.ts";
import type { Solid } from "../../sim/world.ts";
import { words } from "../../content/words.ts";
import { plaza } from "../data/plaza.ts";
import {
  avenueBox,
  buildingBox,
  corners,
  distanceTo,
  entrance,
  heights,
  onward,
  outdoorBoxes,
  sideDoor,
  squareBox,
} from "../plan.ts";
import type { Box, Point } from "../plan.ts";
import type { Building, City, District } from "../schema.ts";
import { footprint } from "./bays.ts";
import { CONSOLE, KERB } from "./collision.ts";
import { bedsOf, gardenOf, strip } from "./garden.ts";
import { groundOf } from "./layout.ts";
import { arc, flatRect, frame, lane, scatter, type Frame } from "./flat.ts";
import {
  besideSeaRoad,
  fromSea,
  isAtSeaRoad,
  onSeaRoad,
  roomInside,
  SEA_ROAD,
  shoreline,
} from "./coast.ts";
import { STREET_SIZES, type Paving, type Place, type StreetObject } from "./land.ts";
import { isMeadow, raised, rocks, softNormalAt } from "./terrain.ts";
import { land } from "../data/land.ts";
import { cutAll, grow, rect } from "./shapes.ts";
import { skylineOf } from "./skyline.ts";
import type { Rect, Sign } from "./types.ts";

// The plaza, the streets, the squares and the ring road, from the same numbers as the map.

/** The way in the middle of a street: free of everything that stands. */
export const WAY = 4.4;
const EDGE = 0.3;
/** Half the width of the line that leads to a door. */
const GUIDE = 0.3;
/** The paved ground around a building. */
const APRON = 1.5;
const DOORSTEP = 10;
/** The exhibit in a place beside a building, from its near side to its far one. */
const TRACK_DEPTH = footprint("autonomous-car", Infinity).depth;
/** Everything in a street repeats after this. */
const STEP = 13;

type Ground = { city: City; districts: District[]; buildings: Building[] };

const angleOf = ([x, y]: Point) => Math.atan2(y, x);
const back = ([x, y]: Point): Point => [-x, -y];
const right = ([x, y]: Point): Point => [y, -x];

/** The districts with a street, in the order of their direction. */
const around = (districts: District[]) =>
  districts
    .filter(({ square }) => square)
    .sort((a, b) => angleOf(a.position) - angleOf(b.position));

/** Each district has one kind of tree along its streets, and its neighbours have the other one. */
const kindOf = ({ id }: District) => id.charCodeAt(0) % 2;

/** Every pair of neighbours, with the angles of their streets. */
function gaps(districts: District[]) {
  const all = around(districts);
  return all.map((one, i) => {
    const other = all[(i + 1) % all.length]!;
    const from = angleOf(one.position);
    const to = angleOf(other.position);
    return { one, other, from, to: to > from ? to : to + Math.PI * 2 };
  });
}
/** Leaves out a straight way of half this width on both sides of an angle. */
const beside = (angle: number, half: number, side: 1 | -1) => (r: number) =>
  angle + side * Math.asin(half / r);

const put = (
  role: StreetObject["role"],
  at: Point,
  toward: Point = [0, -1],
  more: Partial<StreetObject> = {},
): StreetObject => ({ role, at: toWorld(at), heading: planHeading(toward), ...more });

const sign = (at: Point, toward: Point, lines: string[]): Sign => ({
  kind: "street",
  level: "shell",
  at: { ...toWorld(at), y: 1.72 },
  heading: planHeading(toward),
  width: 2.5,
  height: 1.3,
  lines,
});
/** A sign with its post. It is read by somebody who comes from `toward`. */
function signpost(place: Place, at: Point, toward: Point, front: string[], behind?: string[]) {
  const [x, y] = toward;
  const ahead = (by: number): Point => [at[0] + x * by, at[1] + y * by];
  place.objects.push(put("post", at, toward));
  place.signs.push(sign(ahead(0.075), toward, front));
  if (behind) place.signs.push(sign(ahead(-0.075), back(toward), behind));
}

function plazaPlace({ city, districts, buildings }: Ground): Place {
  const place: Place = { id: "plaza", paving: [], objects: [], signs: [] };
  const pave = (of: Paving["of"], pieces: Point[][]) =>
    place.paving.push({ of, pieces, round: true });
  const half = city.avenue.width / 2;
  const chord = Math.sqrt(city.plaza.radius ** 2 - half ** 2);
  const pairs = gaps(districts);
  /** The buildings of the plaza look at it, so no bed is planted before them. */
  const fronts = buildings
    .filter(({ id }) => id.startsWith("p"))
    .map((building) => {
      const district = districts.find(({ id }) => id === "p")!;
      return angleOf(buildingBox(building, district).centre);
    });
  const isPlanted = ({ from, to }: { from: number; to: number }) =>
    !fronts.some((angle) =>
      [angle, angle + Math.PI * 2].some((turned) => turned > from && turned < to),
    );

  // Lines lead to the streets, and to the doors of the plaza itself.
  type Way = { angle: number; district: District | null };
  const ways: Way[] = [
    ...pairs.map(({ from, one }): Way => ({ angle: from, district: one })),
    ...fronts.map((angle): Way => ({ angle, district: null })),
  ].sort((a, b) => a.angle - b.angle);
  const parts = ways.map((way, i) => {
    const next = ways[(i + 1) % ways.length]!;
    const to = next.angle > way.angle ? next.angle : next.angle + Math.PI * 2;
    return { from: way, to: { ...next, angle: to } };
  });

  let from = plaza.fountain.radius;
  for (const { to, of } of plaza.rings) {
    const [r0, r1] = [from, to];
    from = to;
    if (r0 < plaza.guides) {
      if (of !== "beds")
        pave(
          of,
          arc(
            r0,
            r1,
            () => 0,
            () => Math.PI * 2,
          ),
        );
      continue;
    }
    const isLast = to === city.plaza.radius;
    const paved = of === "beds" ? "stone" : of;
    const gapOf = ({ district }: Way) =>
      !district ? GUIDE : of === "beds" ? plaza.gap : isLast ? half : GUIDE;
    for (const { from: way, to: next } of parts) {
      const isBed = of === "beds" && way.district && next.district;
      pave(
        isBed ? "bed" : paved,
        arc(r0, r1, beside(way.angle, gapOf(way), 1), beside(next.angle, gapOf(next), -1)),
      );
      const { angle, district } = way;
      const at = frame([0, 0], district ? onward(district) : [Math.cos(angle), Math.sin(angle)]);
      const end = isLast && district ? chord : undefined;
      const gap = gapOf(way);
      pave("line", lane(at, r0, r1, -GUIDE, GUIDE, end));
      if (gap > GUIDE) {
        pave(paved, lane(at, r0, r1, -gap, -GUIDE, end));
        pave(paved, lane(at, r0, r1, GUIDE, gap, end));
      }
    }
  }

  place.objects.push(put("basin", [0, 0]));
  const on = (r: number, angle: number): Point => [Math.cos(angle) * r, Math.sin(angle) * r];
  for (const pair of pairs) {
    const { one } = pair;
    const ahead = onward(one);
    const at = frame([0, 0], ahead);
    // For somebody in the middle of the plaza the sign is to the right of the street.
    signpost(place, at(5.9, plaza.signs), back(ahead), [one.name, ...namesOf(one, buildings)]);
    if (!isPlanted(pair)) continue;
    const middle = (pair.from + pair.to) / 2;
    const kind = kindOf(one);
    [-1, 0, 1].forEach((side) => {
      const angle = middle + side * 0.17;
      place.objects.push(
        put("tree", on(plaza.trees + (side ? 0 : 0.6), angle), [0, -1], {
          kind,
          size: side ? 0.95 : 1.15,
        }),
      );
    });
    for (const side of [-1, 1]) {
      const bench = middle + side * 0.13;
      place.objects.push(
        put("bush", on(plaza.bushes, middle + side * 0.08), [0, -1], { kind: 0 }),
        put("bush", on(plaza.bushes + 3.9, middle + side * 0.09), [0, -1], { size: 1.2 }),
        put("bench", on(plaza.benches, bench), back(on(1, bench))),
        put("lamp", on(plaza.benches + 0.6, middle + side * 0.27)),
      );
    }
    place.objects.push(put("bin", on(plaza.benches, middle)));
  }
  return place;
}

const namesOf = ({ id }: District, buildings: Building[]) =>
  buildings.filter((building) => building.id.startsWith(id)).map(({ name }) => name);

/** A street from the plaza to a square. It crosses the ring road. */
function avenuePlace(district: District, { city, districts }: Ground, isFree: Free): Place {
  const place: Place = { id: `street-${district.id}`, paving: [], objects: [], signs: [] };
  const box = avenueBox(district, city)!;
  const at = frame([0, 0], box.front);
  const half = box.width / 2;
  const start = Math.sqrt(city.plaza.radius ** 2 - half ** 2);
  const end = start + box.depth;
  const [inner, outer] = [
    city.ring.radius - city.ring.width / 2,
    city.ring.radius + city.ring.width / 2,
  ];
  const pave = (of: Paving["of"], areas: Rect[]) =>
    place.paving.push({ of, pieces: areas.map((area) => flatRect(at, area)) });

  const lengths = [
    [start, inner],
    [outer, end],
  ] as const;
  for (const [z0, z1] of lengths) {
    const both = (from: number, to: number) => [rect(-to, -from, z0, z1), rect(from, to, z0, z1)];
    pave("line", [rect(-GUIDE, GUIDE, z0, z1)]);
    pave("stone", both(GUIDE, WAY));
    pave("dark", both(WAY, WAY + EDGE));
    pave("light", both(WAY + EDGE, half));
  }
  // The crossing: stripes in the direction in which people walk.
  const stripes = 15;
  const wide = box.width / stripes;
  for (const [of, rest] of [
    ["road", 0],
    ["mark", 1],
  ] as const) {
    const mine = Array.from({ length: stripes }, (_, i) => i).filter((i) => i % 2 === rest);
    pave(
      of,
      mine.map((i) => rect(-half + i * wide, -half + (i + 1) * wide, inner, outer)),
    );
  }

  // At the crossing: where the ring road leads, for somebody from the plaza and for somebody from the square.
  const all = around(districts);
  const i = all.indexOf(district);
  const [leftOne, rightOne] = [all[(i + 1) % all.length]!, all.at(i - 1)!];
  const home = districts.find(({ id }) => id === "p")!;
  const { ring, sea } = words.streets;
  /** In the south, between two streets, the road to the sea begins. */
  const toSea = (...both: District[]) => both.every(({ position: [x, y] }) => y < -Math.abs(x));
  const [onLeft, onRight] = [toSea(district, leftOne), toSea(rightOne, district)];
  signpost(place, at(6, inner - 1.4), back(box.front), [
    ring,
    `↑  ${district.name}`,
    `←  ${leftOne.name}`,
    `→  ${rightOne.name}`,
    ...(onLeft ? [`←  ${sea}`] : onRight ? [`→  ${sea}`] : []),
  ]);
  signpost(place, at(-6, outer + 1.4), box.front, [
    ring,
    `↑  ${home.name}`,
    `←  ${rightOne.name}`,
    `→  ${leftOne.name}`,
    ...(onLeft ? [`→  ${sea}`] : onRight ? [`←  ${sea}`] : []),
  ]);

  const isOnRoad = (along: number, room: number) => along > inner - room && along < outer + room;
  const random = scatter(district.id.charCodeAt(0));
  for (let i = 0, along = start + 9; along < end - 3; i++, along += STEP / 2) {
    for (const side of [-1, 1]) {
      const toMiddle = back(right(box.front)).map((part) => part * side) as unknown as Point;
      if (i % 2 === 0 && !isOnRoad(along, 3)) {
        const spot = at(side * 5.85, along);
        place.objects.push(put("planter", spot), {
          ...put("tree", spot),
          at: { ...toWorld(spot), y: 0.4 },
          kind: kindOf(district),
          size: 0.92 + random() * 0.14,
        });
      } else if (i % 2 && !isOnRoad(along, 5)) {
        place.objects.push(
          put("lamp", at(side * 6.4, along)),
          put("bench", at(side * 5.7, along + 1.9), toMiddle),
        );
        if (i % 4 === 1) place.objects.push(put("bin", at(side * 5.7, along - 1.1)));
      }
      // A second row on the grass, less regular.
      const lawn = at(side * (12 + random() * 3), along + random() * 4);
      if (i % 2 && isFree(lawn, 3)) {
        place.objects.push(
          put("tree", lawn, on(random), {
            kind: random() < 0.35 ? 2 : kindOf(district),
            size: 1.1 + random() * 0.4,
          }),
        );
      }
    }
  }
  return place;
}
/** Any direction. */
const on = (random: () => number): Point => {
  const angle = random() * Math.PI * 2;
  return [Math.cos(angle), Math.sin(angle)];
};

/** The square of a district: the way through its middle leads to its landmark. */
function squarePlace(district: District, { buildings, districts }: Ground): Place {
  const place: Place = { id: `square-${district.id}`, paving: [], objects: [], signs: [] };
  const box = squareBox(district)!;
  const at = frame(box.centre, box.front);
  const [w, d] = [box.width / 2, box.depth / 2];
  const pave = (of: Paving["of"], areas: Rect[]) =>
    place.paving.push({ of, pieces: areas.map((area) => flatRect(at, area)) });

  const beds = [-1, 1].flatMap((x) =>
    [-1, 1].map((z) => rect(x * 8.5, x * (w - 4.5), z * 7, z * (d - 5.5))),
  );
  const whole = rect(-w, w, -d, d);
  const inside = rect(-w + 0.6, w - 0.6, -d + 0.6, d - 0.6);
  const way = rect(-WAY, WAY, -d, d);

  // From the line in the middle one more leads to each door: between the beds to the side, and along it.
  const mine = buildings.filter(({ id }) => id.startsWith(district.id));
  const beside = w - 2.55;
  const doors = mine
    .map((building) => acrossAndAlong(at, entrance(buildingBox(building, district))))
    .filter(([x]) => Math.abs(x) > WAY)
    .map(([x, z]) => ({ side: Math.sign(x), z: Math.abs(z) < 0.5 ? 0 : z }));
  const middle = rect(-GUIDE, GUIDE, -d, d);
  const lines = [
    middle,
    ...[-1, 1].flatMap((side) => {
      const here = doors.filter((door) => door.side === side);
      if (!here.length) return [];
      const isStraight = here.every(({ z }) => z === 0);
      const [low, high] = [
        Math.min(...here.map(({ z }) => z)),
        Math.max(...here.map(({ z }) => z)),
      ];
      return [
        rect(side * GUIDE, side * (isStraight ? w : beside - GUIDE), -GUIDE, GUIDE),
        ...(isStraight
          ? []
          : [
              rect(
                side * (beside - GUIDE),
                side * (beside + GUIDE),
                Math.min(0, low) - GUIDE,
                Math.max(0, high) + GUIDE,
              ),
              ...here.map(({ z }) => rect(side * (beside + GUIDE), side * w, z - GUIDE, z + GUIDE)),
            ]),
      ];
    }),
  ];
  const except = (areas: Rect[]) => areas.flatMap((area) => cutAll(area, lines));
  pave("line", lines);
  pave("light", except([way]));
  pave("dark", except(cutAll(whole, [inside, way])));
  pave("stone", except(cutAll(inside, [way, ...beds])));
  pave("bed", beds);

  const random = scatter(district.id.charCodeAt(0));
  beds.forEach(({ x0, x1, z0, z1 }) => {
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const side = Math.sign(x);
    // Tall grass along the two ways through the square, behind the bench, and a little of it under the tree.
    const [near, end] = [side * 8.5, Math.sign(z) * 7];
    for (const [area, step] of [
      [rect(near + side * 0.15, near + side * 1.7, z0 + 0.2, z1 - 0.2), 0.52],
      [rect(near + side * 1.9, side * (w - 4.9), end, end + Math.sign(z) * 1.1), 0.7],
      [rect(x - 1.7, x + 1.7, z - 1, z + 1), 0.6],
    ] as const)
      for (const { role, size, ...to } of strip(area, { step, size: 0.95, bushes: 0 }, random))
        place.objects.push(put(role, at(to.x, to.z), on(random), { size }));
    place.objects.push(put("tree", at(x, z), [0, -1], { kind: kindOf(district), size: 1.2 }));
    for (const [dx, dz] of [
      [-0.32, -0.34],
      [0.34, -0.3],
      [-0.3, 0.34],
      [0.32, 0.32],
    ] as const) {
      place.objects.push(
        put("bush", at(x + dx * (x1 - x0), z + dz * (z1 - z0)), [0, -1], { size: 1.1 }),
      );
    }
    const toMiddle = right(box.front).map((part) => -part * side) as unknown as Point;
    place.objects.push(
      put("bench", at(side * 7.7, z), toMiddle),
      put("lamp", at(side * 7.8, z + Math.sign(z) * -3.3)),
      put("bin", at(side * 7.7, z + 1.8)),
    );
  });

  // Where each building is, for somebody who arrives.
  const ways = mine.map(({ name, position: { across } }) =>
    Math.abs(across) < 8 ? `↑  ${name}` : across < 0 ? `←  ${name}` : `→  ${name}`,
  );
  const home = districts.find(({ id }) => id === "p")!.name;
  signpost(place, at(6.4, -d + 1.4), back(box.front), [district.name, ...ways], [home]);
  return place;
}

/** The direction of the road to the sea. */
const SOUTHWARD = -Math.PI / 2;
/** Half the width of what cars drive on, and of the line in the middle of a road. */
const [DRIVES, DASH] = [4, 0.12];

/** The round road that joins the districts, with trees on its outer side. */
function ringPlace({ city, districts }: Ground, isFree: Free): Place {
  const place: Place = { id: "ring", paving: [], objects: [], signs: [] };
  const { radius, width } = city.ring;
  const half = city.avenue.width / 2;
  const [inner, outer] = [radius - width / 2, radius + width / 2];
  const pave = (of: Paving["of"], pieces: Point[][]) => place.paving.push({ of, pieces });
  for (const { from, to } of gaps(districts)) {
    // Here the road to the sea begins. All rings are cut where its edges and its line meet them.
    const mouth = [SOUTHWARD, SOUTHWARD + Math.PI * 2].find((turn) => turn > from && turn < to);
    const { half: wide } = SEA_ROAD;
    const cuts = [
      beside(from, half, 1),
      ...(mouth === undefined
        ? []
        : [-wide, -DRIVES, -DASH, DASH, DRIVES, wide].map((aside) => beside(mouth, aside, 1))),
      beside(to, half, -1),
    ];
    /** From one cut to the next, and whether that is where cars turn to the sea, or only its edge. */
    const parts = cuts.slice(1).map((end, i) => ({
      start: cuts[i]!,
      end,
      isMouth: i > 1 && i < cuts.length - 3,
      isBeside: i > 0 && i < cuts.length - 2,
    }));
    const ringOf = (r0: number, r1: number, which = parts) =>
      which.flatMap(({ start, end }) => arc(r0, r1, start, end));
    const between = (r0: number, r1: number) => ringOf(r0, r1);
    pave("light", between(inner, inner + 2));
    pave(
      "light",
      ringOf(
        outer - 2,
        outer,
        parts.filter(({ isMouth }) => !isMouth),
      ),
    );
    pave(
      "road",
      ringOf(
        outer - 2,
        outer,
        parts.filter(({ isMouth }) => isMouth),
      ),
    );
    pave("road", [...between(inner + 2, radius - DASH), ...between(radius + DASH, outer - 2)]);
    // The line in its middle ends before the crossing.
    const line = (which: typeof parts) => ringOf(radius - DASH, radius + DASH, which);
    const middle = line(parts.filter(({ isBeside }) => !isBeside));
    pave("road", line(parts.filter(({ isBeside }) => isBeside)));
    pave(
      "mark",
      middle.filter((_, i) => i % 2 === 0),
    );
    pave(
      "road",
      middle.filter((_, i) => i % 2),
    );
  }
  const count = 60;
  const random = scatter(7);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const out: Point = [Math.cos(angle), Math.sin(angle)];
    const spot = (r: number): Point => [out[0] * r, out[1] * r];
    if (isFree(spot(outer + 3.4), 2.4)) {
      place.objects.push(
        put("tree", spot(outer + 3.4), on(random), {
          kind: Math.floor(i / 4) % 2,
          size: 1.05 + random() * 0.3,
        }),
      );
    }
    if (i % 2 && isFree(spot(inner - 1), 1)) place.objects.push(put("lamp", spot(inner - 1)));
  }
  return place;
}

/** A place in the city as metres to the right and ahead: the other way round than `frame`. */
function acrossAndAlong(at: Frame, [x, y]: Point): Point {
  const [ox, oy] = at(0, 0);
  const [rx, ry] = at(1, 0);
  const [ax, ay] = at(0, 1);
  const [dx, dy] = [x - ox, y - oy];
  return [dx * (rx - ox) + dy * (ry - oy), dx * (ax - ox) + dy * (ay - oy)];
}

/** The paved ground around a building, and the way from its door to the street, with its line. */
function apron(building: Building, district: District, { city, districts }: Ground): Paving[] {
  const box = buildingBox(building, district);
  const at = frame(box.centre, box.front);
  const [w, d] = [box.width / 2, box.depth / 2];
  const areas = cutAll(rect(-w - APRON, w + APRON, -d - APRON, d + APRON), [
    rect(-w, w, -d, d),
    rect(-GUIDE, GUIDE, d, d + APRON),
    ...bedsOf(building),
  ]);
  const beds = bedsOf(building).map((area) => flatRect(at, area));
  const pieces = areas.map((area) => flatRect(at, area));
  const line = [flatRect(at, rect(-GUIDE, GUIDE, d, d + APRON))];

  const door = entrance(box);
  const grounds = districts.flatMap((one) => [squareBox(one), avenueBox(one, city)]);
  const far = Math.min(...grounds.map((ground) => (ground ? distanceTo(ground, door) : Infinity)));
  const half = Math.min(DOORSTEP, box.width) / 2;
  const toPlaza = Math.hypot(...door) - city.plaza.radius;
  if (toPlaza < far) {
    // The edge of the plaza is round.
    const out = Math.hypot(...door);
    const steps = [-1, -0.66, -0.33, -GUIDE / half, GUIDE / half, 0.33, 0.66, 1].map(
      (part) => part * half,
    );
    const edge = (x: number) => d + out - Math.sqrt(city.plaza.radius ** 2 - x * x);
    steps.slice(1).forEach((to, i) => {
      const from = steps[i]!;
      (from === -GUIDE ? line : pieces).push([
        at(from, d + APRON),
        at(to, d + APRON),
        at(to, edge(to)),
        at(from, edge(from)),
      ]);
    });
  } else if (far > APRON) {
    pieces.push(flatRect(at, rect(-half, -GUIDE, d + APRON, d + far)));
    pieces.push(flatRect(at, rect(GUIDE, half, d + APRON, d + far)));
    line.push(flatRect(at, rect(-GUIDE, GUIDE, d + APRON, d + far)));
  }
  return [
    { of: "light", pieces },
    { of: "line", pieces: line },
    ...(beds.length ? [{ of: "bed" as const, pieces: beds }] : []),
  ];
}

/**
 * The place in the open beside a building: a light floor with a dark edge, and a line from the side door to the
 * console of its exhibit. Somebody who watches can sit down.
 */
function yard(building: Building, district: District): Pick<Place, "paving" | "objects"> | null {
  const [ground] = outdoorBoxes(building, district);
  if (!ground) return null;
  const box = buildingBox(building, district);
  const at = frame(box.centre, box.front);
  const points = corners(ground.box).map((point) => acrossAndAlong(at, point));
  const [xs, zs] = [points.map(([x]) => x), points.map(([, z]) => z)];
  const whole = rect(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs));
  const { side, z, near } = sideDoor(building.size, whole);
  const wall = building.size.width / 2;
  const x = (away: number) => side * (wall + away);
  const middle = (whole.z0 + whole.z1) / 2;
  const turn = near + 1.4;
  const console =
    (whole.x0 + whole.x1) / 2 -
    side * (TRACK_DEPTH / 2 + KERB.thick + CONSOLE.gap + CONSOLE.depth / 2);
  const lines = [
    rect(x(APRON), x(turn + GUIDE), z - GUIDE, z + GUIDE),
    rect(x(turn - GUIDE), x(turn + GUIDE), z + GUIDE, middle + GUIDE),
    rect(x(turn + GUIDE), console, middle - GUIDE, middle + GUIDE),
  ];
  const inner = grow(whole, -0.4);
  const way = rect(x(APRON), x(near), z - 1.8, z + 1.8);
  const on = (of: Paving["of"], areas: Rect[]): Paving => ({
    of,
    pieces: areas.map((area) => flatRect(at, area)),
  });
  const except = (areas: Rect[]) => areas.flatMap((area) => cutAll(area, lines));
  const outer = side * (wall + near + (whole.x1 - whole.x0) - 1.6);
  const seats = [-6, 0, 6].map((along) =>
    put("bench", at(outer, middle + along), subtract(at(outer - side, 0), at(outer, 0))),
  );
  const lamps = [whole.z0 + 1.2, whole.z1 - 1.2].flatMap((edge) =>
    [near + 1.2, near + (whole.x1 - whole.x0) - 1.2].map((away) => put("lamp", at(x(away), edge))),
  );
  return {
    paving: [
      on("line", lines),
      on("light", except([way])),
      on("dark", except(cutAll(whole, [inner]))),
      on("light", except([inner])),
    ],
    objects: [...seats, ...lamps],
  };
}
const subtract = ([ax, ay]: Point, [bx, by]: Point): Point => [ax - bx, ay - by];

/** Whether something with this much room around it stands on no street and in no building. */
type Free = (at: Point, room: number) => boolean;

function freeGround({ city, districts, buildings }: Ground): Free {
  const boxes: Box[] = [
    ...districts.flatMap((one) =>
      [squareBox(one), avenueBox(one, city)].flatMap((box) => box ?? []),
    ),
    ...buildings.flatMap((building) => {
      const district = districts.find(({ id }) => id === building.id[0])!;
      return [
        buildingBox(building, district),
        ...outdoorBoxes(building, district).map(({ box }) => box),
      ];
    }),
  ];
  return (at, room) => {
    const far = Math.hypot(...at);
    const onRing = Math.abs(far - city.ring.radius) < city.ring.width / 2 + room;
    return (
      !onRing &&
      far > city.plaza.radius + room &&
      roomInside(at) > room &&
      !isAtSeaRoad(at, room) &&
      isMeadow(at, room) &&
      boxes.every((box) => distanceTo(box, at) > room + APRON)
    );
  };
}

/** Trees and bushes on the grass, in small groups, and the hedge that ends the city. */
function fieldPlaces({ city, districts }: Ground, isFree: Free): Place[] {
  return gaps(districts).map(({ one, from, to }, k) => {
    const place: Place = { id: `field-${one.id}`, paving: [], objects: [], signs: [] };
    const random = scatter(31 + k);
    for (let group = 0; group < 16; group++) {
      const angle = from + (to - from) * random();
      const r = Math.sqrt(random()) * (city.radius - 70) + 60;
      const count = 2 + Math.floor(random() * 3);
      const kind = Math.floor(random() * 3);
      for (let i = 0; i < count; i++) {
        const [dx, dy] = on(random);
        const spread = 2 + random() * 5;
        const spot: Point = [Math.cos(angle) * r + dx * spread, Math.sin(angle) * r + dy * spread];
        if (!isFree(spot, 4)) continue;
        const isBush = random() < 0.3;
        place.objects.push(
          put(isBush ? "bush" : "tree", spot, on(random), {
            kind,
            size: isBush ? 0.9 + random() * 0.6 : 1.1 + random() * 0.75,
          }),
        );
      }
    }
    // Short pieces, so they follow the ground.
    const steps = 44;
    const long = 2 * EDGE_OF(city) * Math.tan((to - from) / steps / 2) * 1.01;
    for (let i = 0; i < steps; i++) {
      const angle = from + ((to - from) * (i + 0.5)) / steps;
      const out: Point = [Math.cos(angle), Math.sin(angle)];
      // In the south it goes on beside the road to the sea.
      if (out[1] < 0 && Math.abs(out[0]) * EDGE_OF(city) < SIDE_OF_SEA) continue;
      place.objects.push(
        put("hedge", [out[0] * EDGE_OF(city), out[1] * EDGE_OF(city)], back(out), { size: long }),
      );
    }
    return place;
  });
}
/** The path from the ring road to the lake, the place to look at it, and the stones around the water. */
function lakePlace({ city }: Ground): Place {
  const place: Place = { id: "lake", paving: [], objects: [], signs: [] };
  const { at: middle, radius, path } = land.lookout;
  const pave = (of: Paving["of"], pieces: Point[][]) => place.paving.push({ of, pieces });
  const turned = (r0: number, r1: number) =>
    arc(
      r0,
      r1,
      () => 0,
      () => Math.PI * 2,
    ).map((piece) => piece.map(([x, y]): Point => [middle[0] + x, middle[1] + y]));
  pave("stone", turned(0, radius - 0.6));
  pave("dark", turned(radius - 0.6, radius));
  // The round ends of the path fit to the ring road and to the round lookout.
  const outer = city.ring.radius + city.ring.width / 2;
  const count = 4;
  const across = (i: number) => (i / count - 0.5) * path;
  pave(
    "light",
    Array.from({ length: count }, (_, i): Point[] => {
      const [x0, x1] = [across(i), across(i + 1)];
      const start = (x: number) => Math.sqrt(outer ** 2 - x * x);
      const end = (x: number) => middle[1] - Math.sqrt(radius ** 2 - x * x);
      return [
        [x0, start(x0)],
        [x1, start(x1)],
        [x1, end(x1)],
        [x0, end(x0)],
      ];
    }),
  );
  for (const side of [-1, 1]) {
    place.objects.push(
      put("bench", [middle[0] + side * 3.4, middle[1] + 2.6], [side * 0.25, 1]),
      put("lamp", [middle[0] + side * 6, middle[1] - 1.4]),
      put("bush", [middle[0] + side * 8.4, middle[1] - 3.4], [0, 1], { size: 1.2 }),
    );
  }
  place.objects.push(put("bin", [middle[0] + 5.4, middle[1] + 1.4]));
  for (const { at, size, turn, kind } of rocks())
    place.objects.push(put("rock", at, [Math.cos(turn), Math.sin(turn)], { size, kind }));
  return place;
}

/** Where the border stands beside the road to the sea, to the west and to the east of its middle. */
const SIDE_OF_SEA = land.sea.border.half + 2;

/** Higher than three jumps from a hill above it. What is seen of the hedge is much lower. */
export const HEDGE_STOPS = 30;

/** Higher than three jumps from the beach, and deeper than the sea. */
const unseenWall = (at: Point, long: number, heading: number): Solid => ({
  kind: "barrier",
  at: { ...toWorld(at), y: -3 },
  size: vec(long, 24, 1.8),
  heading,
  unseen: true,
});

/** The long road to the sea with the round place at its end, and the promenade. */
function seaPlace({ districts }: Ground, isFree: Free): Place {
  const { turn, promenade, joins } = land.sea;
  const { half, from, to } = SEA_ROAD;
  const place: Place = { id: "sea", paving: [], objects: [], signs: [] };
  const pave = (of: Paving["of"], pieces: Point[][]) => place.paving.push({ of, pieces });
  const { objects } = place;

  type Edge = (r: number) => number;
  const round = (r0: number, r1: number, a: Edge = () => 0, b: Edge = () => Math.PI * 2) =>
    arc(r0, r1, a, b).map((piece) =>
      piece.map(([x, y]): Point => [turn.at[0] + x, turn.at[1] + y]),
    );
  const rim = turn.radius - 2;
  const north = Math.PI / 2;
  /** The edge of the round place, where the road meets it: so far to both sides of its middle. */
  const gate = (a: number, b: number) =>
    round(rim, turn.radius, beside(north, a, 1), beside(north, b, 1));
  /** From the round outer side of such pieces straight on to another line. */
  const onTo = (pieces: Point[][], y: number) =>
    pieces.map((piece): Point[] => {
      const [, one, other] = piece as [Point, Point, Point, Point];
      return [one, other, [other[0], y], [one[0], y]];
    });

  // Its first and its last edge are round, so they fit to the ring road and to the round place.
  const rows = Math.round((to - from) / 3);
  const south = (row: number, across: number) =>
    row === 0 ? Math.sqrt(from ** 2 - across ** 2) : from + ((to - from) * row) / rows;
  const along = (a: number, b: number) => [
    ...Array.from({ length: rows - 1 }, (_, row): Point[] => [
      besideSeaRoad(a, south(row, a)),
      besideSeaRoad(b, south(row, b)),
      besideSeaRoad(b, south(row + 1, b)),
      besideSeaRoad(a, south(row + 1, a)),
    ]),
    ...onTo(gate(a, b), -south(rows - 1, 0)),
  ];
  pave("light", [...along(-half, -DRIVES), ...along(DRIVES, half)]);
  pave("road", [...along(-DRIVES, -DASH), ...along(DASH, DRIVES)]);
  const line = along(-DASH, DASH);
  pave(
    "mark",
    line.filter((_, i) => i % 2),
  );
  pave(
    "road",
    line.filter((_, i) => i % 2 === 0),
  );

  // The round place: a bed in the middle, the way of the cars around it, and a light edge that opens to the road.
  pave("bed", round(0, turn.bed - 0.6));
  pave("light", round(turn.bed - 0.6, turn.bed));
  pave("road", round(turn.bed, rim));
  const beach = north + Math.PI;
  const toBeach = round(rim, turn.radius, beside(beach, -joins, 1), beside(beach, joins, 1));
  pave("road", [...gate(-DRIVES, -DASH), ...gate(-DASH, DASH), ...gate(DASH, DRIVES)]);
  pave("light", [
    ...gate(-half, -DRIVES),
    ...gate(DRIVES, half),
    ...round(rim, turn.radius, beside(north, half, 1), beside(beach, -joins, 1)),
    ...toBeach,
    ...round(rim, turn.radius, beside(beach, joins, 1), beside(north + Math.PI * 2, half, -1)),
  ]);

  // From it to the promenade, and the promenade with a dark edge toward the sand.
  pave("light", onTo(toBeach, promenade.from));
  const at = frame([0, 0], [0, 1]);
  const whole = rect(-promenade.wide / 2, promenade.wide / 2, promenade.to, promenade.from);
  const inner = rect(whole.x0 + 0.6, whole.x1 - 0.6, whole.z0 + 0.6, whole.z1);
  pave("stone", [flatRect(at, inner)]);
  pave(
    "dark",
    cutAll(whole, [inner]).map((area) => flatRect(at, area)),
  );

  // Benches look at the water, with lamps and beds behind them.
  const toSea: Point = [0, -1];
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 13;
    objects.push(put("bench", [x, promenade.to + 1.7], toSea));
    if (i % 2) objects.push(put("bin", [x + 2.3, promenade.to + 1.6], toSea));
    if (i < 7) objects.push(put("lamp", [x + 6.5, promenade.from - 0.9]));
    if (Math.abs(x) < joins + 4) continue;
    const spot: Point = [x, promenade.from - 1.6];
    objects.push(put("planter", spot), {
      ...put("bush", spot),
      at: { ...toWorld(spot), y: 0.4 },
      size: 0.9,
    });
  }
  const random = scatter(83);
  for (let i = 0; i < 26; i++) {
    const [x, y] = on(random);
    const r = Math.sqrt(random()) * (turn.bed - 1.3);
    const isBush = i < 4;
    objects.push(
      put(isBush ? "bush" : "grass", [turn.at[0] + x * r, turn.at[1] + y * r], on(random), {
        size: isBush ? 1 : 1.05,
      }),
    );
  }

  // Trees and lamps beside the road. Behind its last rise nothing stands before the sea.
  for (let i = 0, d = from + 14; d < to - 6; i++, d += STEP) {
    const side = i % 2 ? 1 : -1;
    objects.push(put("lamp", besideSeaRoad(side * (half + 0.9), d), onSeaRoad(d).ahead));
    if (d > OPENS) continue;
    for (const way of [-1, 1]) {
      const spot = besideSeaRoad(way * (half + 4.2 + random() * 1.6), d + 5 + random() * 3);
      if (!isFree(spot, 2.4)) continue;
      objects.push(
        put("tree", spot, on(random), { kind: way === side ? 2 : 1, size: 1 + random() * 0.35 }),
      );
    }
  }

  // Where it begins: the way to the sea, and for somebody who comes back the way to the districts.
  const [west, east] = [-1, 1].map(
    (side) =>
      districts
        .filter(({ square, position: [x] }) => square && x * side > 0)
        .reduce((best, one) => (one.position[1] < best.position[1] ? one : best)).name,
  );
  const { ring, seaRoad, sea } = words.streets;
  signpost(
    place,
    besideSeaRoad(-half - 1.6, from + 3.4),
    [0, 1],
    [seaRoad, `↑  ${sea}`],
    // Ahead there is only grass: the road ends here.
    [ring, `←  ${west}`, `→  ${east}`],
  );
  return place;
}

/** Metres to the south of the plaza: from here on the land beside the road is low, and the sea is seen. */
const OPENS = land.sea.road.rise.at + 22;

/** The meadow between the city and the sea, and the border: a hedge as far as the sand, then rocks into the water. */
function shorePlace({ city }: Ground, isFree: Free): Place {
  const { border } = land.sea;
  const { from, to } = SEA_ROAD;
  const place: Place = { id: "field-sea", paving: [], objects: [], signs: [], walls: [] };
  const { objects } = place;
  const random = scatter(47);
  for (let group = 0; group < 46; group++) {
    const [x, y] = [(random() - 0.5) * 2 * border.half, -(from + 6) - random() * (to - from)];
    const kind = Math.floor(random() * 3);
    for (let i = 0; i < 3; i++) {
      const [dx, dy] = on(random);
      const spread = 2 + random() * 6;
      const spot: Point = [x + dx * spread, y + dy * spread];
      const isBush = random() < 0.35 || -spot[1] > OPENS;
      // Inside of the circle the field of the city goes on.
      if (Math.hypot(...spot) < city.radius - 8 || !isFree(spot, 4)) continue;
      objects.push(
        put(isBush ? "bush" : "tree", spot, on(random), {
          kind,
          size: isBush ? 0.9 + random() * 0.6 : 1.05 + random() * 0.6,
        }),
      );
    }
  }
  // Tall grass in groups where the meadow ends and the sand begins, and some low bushes behind it.
  for (let group = 0; group < 74; group++) {
    const x = (random() - 0.5) * 2 * (border.half - 3);
    const y = shoreline(x) + 35 + random() * 12 + random() ** 2 * 26;
    const bush: Point = [x, y + 2 + random() * 4];
    if (group % 4 === 0 && y - shoreline(x) > 44 && isFree(bush, 1.6))
      objects.push(put("bush", bush, on(random), { kind: 1, size: 0.75 + random() * 0.5 }));
    for (let i = 0; i < 6; i++) {
      const [dx, dy] = on(random);
      const spread = 0.4 + random() * 1.9;
      const spot: Point = [x + dx * spread * 1.5, y + dy * spread];
      if (isAtSeaRoad(spot, 0.8)) continue;
      objects.push(put("grass", spot, on(random), { size: 0.7 + random() * 0.65 }));
    }
  }

  for (const side of [-1, 1]) {
    const x = side * SIDE_OF_SEA;
    const corner = -Math.sqrt(EDGE_OF(city) ** 2 - SIDE_OF_SEA ** 2);
    const [start, end] = [corner + 3, shoreline(x) + 38];
    const pieces = Math.ceil((start - end) / 6.5);
    const long = (start - end) / pieces;
    for (let i = 0; i < pieces; i++)
      objects.push(put("hedge", [x, start - long * (i + 0.5)], [-side, 0], { size: long * 1.01 }));
    // From the corner to the next piece of the round hedge.
    const angle = Math.atan2(corner, x) + side * 0.014;
    const out: Point = [Math.cos(angle), Math.sin(angle)];
    objects.push(
      put("hedge", [out[0] * EDGE_OF(city), out[1] * EDGE_OF(city)], back(out), { size: 7.6 }),
    );
    for (let y = end; fromSea([x, y]) > -9; y -= 1.5 + random() * 0.8)
      objects.push(
        put("rock", [x + side * random() * 1.6, y], on(random), {
          size: 1.2 + random() * 1.3,
          kind: Math.floor(random() * 3),
        }),
      );
    place.walls!.push(unseenWall([x, (end + border.end) / 2], end - border.end + 6, Math.PI / 2));
  }
  place.walls!.push(unseenWall([0, border.end - 2], SIDE_OF_SEA * 2 + 4, 0));
  return place;
}

/** What is planned for flat ground, on the real ground. */
function onGround(place: Place): Place {
  return {
    ...place,
    objects: place.objects.map((object) => {
      const normal = softNormalAt([object.at.x, -object.at.z]);
      const leans = ["bench", "planter", "bush", "bin", "hedge"].includes(object.role);
      return { ...raised(object), ...(leans && normal.y < 0.9999 && { lean: normal }) };
    }),
    signs: place.signs.map(raised),
  };
}

/** Where the hedge stands: nobody goes further. */
export const EDGE_OF = (city: City) => city.radius + 2;

/** All ground of the city, and what can be seen behind it. */
export function landOf(ground: Ground): Place[] {
  const isFree = freeGround(ground);
  const streets = around(ground.districts);
  const aprons: Place = {
    id: "aprons",
    paving: ground.buildings.flatMap((building) =>
      apron(
        building,
        ground.districts.find(({ id }) => id === building.id[0])!,
        ground,
      ),
    ),
    objects: [],
    signs: [],
  };
  for (const building of ground.buildings) {
    const own = yard(
      building,
      ground.districts.find(({ id }) => id === building.id[0])!,
    );
    aprons.objects.push(...gardenOf(building, heights(building, ground.city), groundOf(building)));
    aprons.paving.push(...(own?.paving ?? []));
    aprons.objects.push(...(own?.objects ?? []));
  }
  const places = [
    plazaPlace(ground),
    ...streets.map((district) => avenuePlace(district, ground, isFree)),
    ...streets.map((district) => squarePlace(district, ground)),
    ringPlace(ground, isFree),
    ...fieldPlaces(ground, isFree),
    lakePlace(ground),
    seaPlace(ground, isFree),
    shorePlace(ground, isFree),
    aprons,
  ];
  return [
    ...places.map(onGround),
    { id: "skyline", paving: [], objects: [], signs: [], blocks: skylineOf(ground.city) },
  ];
}

const block = (at: Vec3, width: number, height: number, depth: number, heading: number): Solid => ({
  kind: "barrier",
  at: vec(at.x, at.y + height / 2, at.z),
  size: vec(width, height, depth),
  heading,
});

/** The wall of the fountain with its two steps, and the bowl in the middle, on which nobody can climb. */
function fountainSolids(at: Vec3): Solid[] {
  const { radius, wall, step, rim, bowl } = plaza.fountain;
  const parts = 32;
  const ring = (inner: number, outer: number, high: number) =>
    Array.from({ length: parts }, (_, i) => {
      const angle = (i / parts) * Math.PI * 2;
      const r = (inner + outer) / 2;
      const place = vec(at.x + Math.sin(angle) * r, at.y, at.z + Math.cos(angle) * r);
      const wide = 2 * outer * Math.tan(Math.PI / parts);
      return block(place, wide, high, outer - inner, angle);
    });
  const corners = 16;
  const [long, short] = [
    bowl.radius * 2 * Math.cos(Math.PI / corners),
    bowl.radius * 2 * Math.sin(Math.PI / corners),
  ];
  return [
    ...ring(radius - wall, radius, rim),
    ...ring(radius, radius + step, rim / 2),
    ...ring(radius - wall - step, radius - wall, rim / 2),
    ...Array.from({ length: corners / 2 }, (_, i) =>
      block(at, long, 4, short, (i * Math.PI * 2) / corners),
    ),
  ];
}

/** Everything on the ground that people bump into. The ground itself is not a solid: see `terrain.ts`. */
export function landSolids(places: Place[]): Solid[] {
  return [
    ...places.flatMap(({ walls = [] }) => walls),
    ...places.flatMap(({ objects }) =>
      objects.flatMap(({ role, at, heading, size = 1 }): Solid[] => {
        const { width, depth, height, stops } = STREET_SIZES[role];
        if (role === "basin") return fountainSolids(at);
        if (role === "hedge")
          return [block(vec(at.x, at.y - 2, at.z), size, HEDGE_STOPS, depth, heading)];
        if (stops === false) return [];
        if (stops)
          return [block(at, stops.width * size, stops.height, stops.width * size, heading)];
        return [block(at, width, height, depth, heading)];
      }),
    ),
  ];
}
