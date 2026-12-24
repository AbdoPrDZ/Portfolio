import {
  CanvasTexture,
  Euler,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from "three";
import { buildings } from "@/city/data/buildings";
import { districts } from "@/city/data/districts";
import { land } from "@/city/data/land";
import { shoreline } from "@/city/kit/coast";
import { buildingBox, corners, type Point } from "@/city/plan";
import { words } from "@/content/words";
import type { Skin } from "@/scene/skins/base";
import { TURNS } from "@/sim/car/engine";
import type { Game } from "@/sim/game";
import { clamp } from "@/sim/space";
import { DASH } from "./seats";

// The two screens before the driver: the instruments behind the wheel, and a map of the city that turns with the car.
// They are drawn only while somebody can see them, and not with every picture.

/** Points of a screen for each metre, and seconds between two of its pictures. */
const PIXELS = 2300;
const EVERY = { cluster: 1 / 22, middle: 1 / 14 };
/** They are drawn with the first pictures of the city, so nobody waits for them later. */
const FIRST = 4;
/** Points of the map for each metre of the city, and the part of the city on it: from west to east, from south to north. */
const MAP = { scale: 1.6, x: [-330, 330], y: [-500, 320] } as const;
/** So many metres the map shows from its middle to its upper edge. A fast driver sees further. */
const SHOWS = { slow: 75, fast: 170, at: 45 };
/** The round scales: where they begin and end, in radians, and their highest numbers. */
const SCALE = { from: Math.PI * 0.78, to: Math.PI * 2.22 };
const DIALS = { turns: 7, speed: 260 };

const CITY = "Pr’s Land";

type Paint = CanvasRenderingContext2D;
type Colours = Skin["car"]["screen"];

const two = (n: number) => String(n).padStart(2, "0");
const timeOf = (hour: number) => {
  const minutes = Math.floor(hour * 60 + 0.01) % (24 * 60);
  return `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
};

function drawMap(game: Game, colours: Colours) {
  const { scale, x, y } = MAP;
  const canvas = document.createElement("canvas");
  canvas.width = (x[1] - x[0]) * scale;
  canvas.height = (y[1] - y[0]) * scale;
  const paint = canvas.getContext("2d")!;
  // From here on a place on it is a place on the map of the city, with y to the north.
  paint.setTransform(scale, 0, 0, -scale, -x[0] * scale, y[1] * scale);
  const area = (points: Point[], colour: string) => {
    paint.fillStyle = colour;
    paint.beginPath();
    for (const [i, [px, py]] of points.entries()) paint[i ? "lineTo" : "moveTo"](px, py);
    paint.fill();
  };
  area(
    [
      [x[0], y[0]],
      [x[1], y[0]],
      [x[1], y[1]],
      [x[0], y[1]],
    ],
    colours.land,
  );
  const shore = Array.from({ length: 67 }, (_, i): Point => {
    const at = x[0] + i * 10;
    return [at, shoreline(at)];
  });
  area([...shore, [x[1], y[0]], [x[0], y[0]]], colours.water);
  paint.fillStyle = colours.water;
  paint.beginPath();
  paint.ellipse(...land.lake.at, land.lake.wide, land.lake.long, 0, 0, Math.PI * 2);
  paint.fill();
  paint.strokeStyle = colours.road;
  paint.lineCap = paint.lineJoin = "round";
  // The two lanes of a street become one line.
  paint.lineWidth = 7;
  paint.beginPath();
  for (const { points } of game.level.traffic?.roads.lanes ?? [])
    for (const [i, [px, py]] of points.entries()) paint[i ? "lineTo" : "moveTo"](px, py);
  paint.stroke();
  for (const building of buildings) {
    const district = districts.find(({ id }) => id === building.id[0])!;
    area(corners(buildingBox(building, district)), colours.house);
  }
  return canvas;
}

function createScreen({ at, size, leans, turns }: (typeof DASH)["cluster"]) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(size[0] * PIXELS);
  canvas.height = Math.round(size[1] * PIXELS);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  texture.generateMipmaps = false;
  const material = new MeshBasicMaterial({ map: texture, toneMapped: false, fog: false });
  const mesh = new Mesh(new PlaneGeometry(...size), material);
  // A plane looks to +z, and the driver sits behind the screen.
  const place = new Matrix4()
    .compose(
      new Vector3(...at),
      new Quaternion().setFromEuler(new Euler(leans, turns, 0, "YXZ")),
      new Vector3(1, 1, 1),
    )
    .multiply(new Matrix4().makeRotationY(Math.PI));
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  return {
    mesh,
    paint: canvas.getContext("2d")!,
    /** In points of its canvas. */
    wide: canvas.width,
    high: canvas.height,
    since: Infinity,
    put: (car: Matrix4) => mesh.matrix.multiplyMatrices(car, place),
    /** Shows what was drawn. */
    show: () => (texture.needsUpdate = true),
    dispose() {
      texture.dispose();
      material.dispose();
      mesh.geometry.dispose();
    },
  };
}

/** One round instrument with its needle. `share` is from 0 to 1. */
function dial(
  paint: Paint,
  {
    x,
    y,
    r,
    share,
    steps,
    red = 1,
  }: Record<"x" | "y" | "r" | "share" | "steps", number> & { red?: number },
  colour: string,
  colours: Colours,
) {
  const angle = (part: number) => SCALE.from + (SCALE.to - SCALE.from) * part;
  const arc = (from: number, to: number, width: number, style: string) => {
    paint.strokeStyle = style;
    paint.lineWidth = width;
    paint.beginPath();
    paint.arc(x, y, r, angle(from), angle(to));
    paint.stroke();
  };
  paint.lineCap = "butt";
  arc(0, 1, r * 0.13, colours.line);
  if (red < 1) arc(red, 1, r * 0.13, "#7c1616");
  if (share > 0.004) arc(0, share, r * 0.13, colour);
  paint.strokeStyle = colours.quiet;
  for (let i = 0; i <= steps; i++) {
    const [cos, sin] = [Math.cos(angle(i / steps)), Math.sin(angle(i / steps))];
    paint.lineWidth = r * 0.03;
    paint.beginPath();
    paint.moveTo(x + cos * r * 0.88, y + sin * r * 0.88);
    paint.lineTo(x + cos * r * 0.76, y + sin * r * 0.76);
    paint.stroke();
  }
  const [cos, sin] = [Math.cos(angle(share)), Math.sin(angle(share))];
  paint.strokeStyle = colours.text;
  paint.lineCap = "round";
  paint.lineWidth = r * 0.05;
  paint.beginPath();
  paint.moveTo(x + cos * r * 0.52, y + sin * r * 0.52);
  paint.lineTo(x + cos * r * 1.02, y + sin * r * 1.02);
  paint.stroke();
}

export function createScreens({ car: { screen: colours } }: Skin) {
  const [cluster, middle] = [createScreen(DASH.cluster), createScreen(DASH.middle)];
  const group = new Group();
  group.add(cluster.mesh, middle.mesh);
  let font = "";
  let map: HTMLCanvasElement | null = null;
  let drawn = 0;

  const text = (
    paint: Paint,
    say: string,
    [x, y]: [number, number],
    size: number,
    { weight = 600, colour = colours.text, align = "center" as CanvasTextAlign } = {},
  ) => {
    font ||= getComputedStyle(document.body).fontFamily;
    paint.font = `${weight} ${size}px ${font}`;
    paint.textAlign = align;
    paint.textBaseline = "middle";
    paint.fillStyle = colour;
    paint.fillText(say, x, y);
  };

  function drawCluster(game: Game) {
    const { paint, wide: w, high: h } = cluster;
    const { mine, engine } = game.cars!;
    const speed = Math.abs(mine?.body.speed ?? 0) * 3.6;
    const stage = mine?.body.boost ?? 0;
    const colour = [colours.text, colours.turbo, colours.extra][stage]!;
    paint.fillStyle = colours.ground;
    paint.fillRect(0, 0, w, h);
    const r = h * 0.38;
    const round = { y: h * 0.54, r };
    const light = stage ? colour : colours.turbo;
    const turns = clamp(engine.rpm / (DIALS.turns * 1000), 0, 1);
    dial(
      paint,
      { ...round, x: w * 0.19, share: turns, steps: 7, red: TURNS.most / 7000 },
      light,
      colours,
    );
    text(paint, String(engine.gear), [w * 0.19, round.y - r * 0.02], h * 0.3, { weight: 700 });
    text(paint, (engine.rpm / 1000).toFixed(1), [w * 0.19, round.y + r * 0.62], h * 0.085, {
      colour: colours.quiet,
    });
    const share = clamp(speed / DIALS.speed, 0, 1);
    dial(paint, { ...round, x: w * 0.81, share, steps: 13 }, light, colours);
    text(paint, timeOf(game.clock.hour), [w * 0.81, round.y + r * 0.02], h * 0.12, {
      colour: colours.quiet,
    });
    text(paint, String(Math.round(speed)), [w / 2, h * 0.4], h * 0.46, { weight: 700 });
    text(paint, words.car.speed, [w / 2, h * 0.68], h * 0.09, { colour: colours.quiet });
    text(paint, words.car.stages[stage]!, [w / 2, h * 0.85], h * 0.11, { colour });
    cluster.show();
  }

  function drawMiddle(game: Game) {
    const { paint, wide: w, high: h } = middle;
    const { mine } = game.cars!;
    map ??= drawMap(game, colours);
    paint.setTransform(1, 0, 0, 1, 0, 0);
    paint.fillStyle = colours.land;
    paint.fillRect(0, 0, w, h);
    if (mine) {
      const { at, heading } = mine.body.view(game.between);
      const fast = clamp(Math.abs(mine.body.speed) / SHOWS.at, 0, 1);
      const zoom = (h * 0.66) / (SHOWS.slow + (SHOWS.fast - SHOWS.slow) * fast) / MAP.scale;
      // The car stays in the middle and looks up, and the city turns around it.
      paint.translate(w / 2, h * 0.66);
      paint.rotate(heading - Math.PI);
      paint.scale(zoom, zoom);
      paint.drawImage(map, -(at.x - MAP.x[0]) * MAP.scale, -(MAP.y[1] + at.z) * MAP.scale);
      paint.setTransform(1, 0, 0, 1, w / 2, h * 0.66);
      const size = h * 0.06;
      paint.fillStyle = [colours.text, colours.turbo, colours.extra][mine.body.boost]!;
      paint.strokeStyle = colours.ground;
      paint.lineWidth = size * 0.28;
      paint.beginPath();
      paint.moveTo(0, -size);
      paint.lineTo(size * 0.72, size * 0.8);
      paint.lineTo(0, size * 0.42);
      paint.lineTo(-size * 0.72, size * 0.8);
      paint.closePath();
      paint.stroke();
      paint.fill();
      paint.setTransform(1, 0, 0, 1, 0, 0);
    }
    paint.fillStyle = colours.ground;
    paint.fillRect(0, 0, w, h * 0.15);
    text(paint, CITY, [w * 0.04, h * 0.08], h * 0.085, { align: "left" });
    text(paint, timeOf(game.clock.hour), [w * 0.96, h * 0.08], h * 0.085, { align: "right" });
    middle.show();
  }

  return {
    group,
    /** `car` is where the car stands whose inside is seen, if there is one. */
    frame(game: Game, car: Matrix4 | null, seconds: number) {
      drawn++;
      group.visible = drawn <= FIRST || car !== null;
      if (!group.visible) return;
      if (car) for (const one of [cluster, middle]) one.put(car);
      cluster.since += seconds;
      middle.since += seconds;
      if (cluster.since > EVERY.cluster) {
        cluster.since = 0;
        drawCluster(game);
      } else if (middle.since > EVERY.middle) {
        middle.since = 0;
        drawMiddle(game);
      }
    },
    dispose() {
      cluster.dispose();
      middle.dispose();
    },
  };
}
