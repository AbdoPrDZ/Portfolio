import { buildings } from "@/city/data/buildings";
import { city } from "@/city/data/city";
import { land } from "@/city/data/land";
import { besideSeaRoad, SEA_ROAD, shoreline } from "@/city/kit/coast";
import { districts } from "@/city/data/districts";
import { districtOf, roomId } from "@/city/places";
import {
  avenueBox,
  buildingBox,
  corners,
  entrance,
  outdoorBoxes,
  squareBox,
  type Box,
  type Point,
} from "@/city/plan";
import type { Building, District } from "@/city/schema";
import type { Selection } from "./selection";

/** In the city y grows to the north, in a drawing it grows downward. Turned around here and nowhere else. */
const toMap = ([x, y]: Point): Point => [x, -y];
const outline = (box: Box) => corners(box).map(toMap).join(" ");

const VIEW = 300;
const ZOOM = 4;

const { turn, promenade, border } = land.sea;
const steps = (from: number, to: number, by: number) =>
  Array.from({ length: Math.round((to - from) / by) + 1 }, (_, i) => from + i * by);
const SEA = {
  land: [
    [-border.half, 0],
    ...steps(-border.half, border.half, 5).map((x): Point => [x, shoreline(x)]),
    [border.half, 0],
  ] as Point[],
  water: [
    [border.half, border.end],
    [-border.half, border.end],
    ...steps(-border.half, border.half, 5).map((x): Point => [x, shoreline(x)]),
  ] as Point[],
  road: steps(SEA_ROAD.from, SEA_ROAD.to, 6).map((south) => besideSeaRoad(0, south)),
};
/** In whole centimetres: the last digit of a sine is not the same on the server and in every browser. */
const drawn = (points: Point[]) =>
  points
    .map(toMap)
    .map((at) => at.map((part) => part.toFixed(2)))
    .join(" ");

/** The middle of the picture and its scale. The whole city is seen with the sea, and a district from close by. */
function view(district?: District) {
  if (!district) return { middle: [0, 127] as Point, scale: 0.7 };
  const [x, y] = district.position;
  const distance = Math.hypot(x, y);
  // Its landmark is on the far side of the square, and the pavilion is south of the plaza.
  const middle: Point = distance ? [x * (1 + 14 / distance), y * (1 + 14 / distance)] : [0, -16];
  return { middle: toMap(middle), scale: ZOOM };
}

/** Where the name of a district does not cover a building. */
function labelPoint({ position: [x, y] }: District): Point {
  if (!y) return toMap(x ? [x, 58] : [0, 0]);
  return toMap([x * 1.35, y * 1.48]);
}

function lines(name: string) {
  return name.split(" ").reduce<string[]>((rows, word) => {
    const last = rows.at(-1);
    if (last && `${last} ${word}`.length <= 12) return [...rows.slice(0, -1), `${last} ${word}`];
    return [...rows, word];
  }, []);
}

export function CityPlan({ district, building, room }: Selection) {
  const { middle, scale } = view(district);
  return (
    <div className="relative overflow-hidden bg-deep max-lg:h-[60dvh]">
      <svg
        viewBox={`${-VIEW} ${-VIEW} ${VIEW * 2} ${VIEW * 2}`}
        className="size-full"
        role="group"
        aria-label="Plan of the city"
      >
        <g
          className="transition-transform duration-500 ease-out"
          style={{
            transform: `scale(${scale}) translate(${-middle[0]}px, ${-middle[1]}px)`,
          }}
        >
          <polygon points={drawn(SEA.land)} className="fill-navy" />
          <polygon points={drawn(SEA.water)} className="fill-electric/40" />
          <circle r={city.radius} className="fill-navy" />
          <g className="fill-graphite stroke-graphite">
            <polyline points={drawn(SEA.road)} fill="none" strokeWidth={city.ring.width} />
            <circle cx={turn.at[0]} cy={-turn.at[1]} r={turn.radius} stroke="none" />
            <rect
              x={-promenade.wide / 2}
              y={-promenade.from}
              width={promenade.wide}
              height={promenade.from - promenade.to}
              stroke="none"
            />
          </g>
          <g className="fill-graphite stroke-graphite">
            <circle r={city.ring.radius} fill="none" strokeWidth={city.ring.width} />
            {districts.map((item) => {
              const avenue = avenueBox(item, city);
              return avenue && <polygon key={item.id} points={outline(avenue)} stroke="none" />;
            })}
          </g>
          {districts.map((item) => (
            <Ground key={item.id} district={item} selected={item === district} near={!!district} />
          ))}
          {buildings.map((item) => (
            <Lot key={item.id} building={item} selected={item === building} near={!!district} />
          ))}
          {buildings.flatMap((item) =>
            outdoorBoxes(item, districtOf(item)).map(({ room: outdoor, box }) => (
              <Outdoor
                key={outdoor.id}
                address={roomId(item.id, 0, outdoor.id)}
                name={outdoor.name}
                box={box}
                selected={outdoor === room}
                near={!!district}
              />
            )),
          )}
        </g>
      </svg>
      <p className="pointer-events-none absolute right-5 bottom-4 text-sm text-mist">
        North is up.{" "}
        {!district ? "The city is 540 m wide." : "The line on a building is its entrance."}
      </p>
      {district && (
        <a href="#" className="text-link absolute top-4 left-5 py-2">
          Whole city
        </a>
      )}
    </div>
  );
}

/** The plaza or a square, and the name of the district. */
function Ground({
  district,
  selected,
  near,
}: {
  district: District;
  selected: boolean;
  near: boolean;
}) {
  const square = squareBox(district);
  const [x, y] = near ? toMap(district.position) : labelPoint(district);
  const look = `transition-colors group-hover:fill-[#2d4263] group-focus-visible:fill-[#2d4263] ${
    selected ? "fill-[#2d4263]" : "fill-[#24354f]"
  }`;
  return (
    <a href={`#${district.id}`} className="group outline-none" aria-label={district.name}>
      {square ? (
        <polygon points={outline(square)} className={look} />
      ) : (
        <circle r={city.plaza.radius} className={look} />
      )}
      <text
        x={x}
        y={y}
        textAnchor="middle"
        dominantBaseline="middle"
        className={`fill-white font-medium group-hover:fill-cyan group-focus-visible:fill-cyan ${near ? "text-[3.6px]" : "text-[15px]"}`}
      >
        {district.name}
      </text>
    </a>
  );
}

function Lot({
  building,
  selected,
  near,
}: {
  building: Building;
  selected: boolean;
  near: boolean;
}) {
  const district = districtOf(building);
  const box = buildingBox(building, district);
  const [x, y] = toMap(box.centre);
  const [doorX, doorY] = toMap(entrance(box));
  const [frontX, frontY] = toMap(box.front);
  const name = near ? lines(building.name) : [];
  const look = `transition-colors group-hover:stroke-white group-focus-visible:stroke-white ${
    selected ? "fill-lit stroke-lit" : "fill-[#142743] stroke-cyan/60"
  }`;
  return (
    <a
      href={`#${building.id}`}
      className="group outline-none"
      aria-label={`${building.id.toUpperCase()}, ${building.name}`}
    >
      <title>{building.name}</title>
      <polygon
        points={outline(box)}
        vectorEffect="non-scaling-stroke"
        strokeWidth={district.landmark === building.id ? 2.5 : 1}
        className={look}
      />
      <line
        x1={doorX - frontY * 3}
        y1={doorY + frontX * 3}
        x2={doorX + frontY * 3}
        y2={doorY - frontX * 3}
        vectorEffect="non-scaling-stroke"
        className="stroke-lit stroke-4"
      />
      <text
        x={x}
        y={near ? y - name.length * 1.5 : y}
        textAnchor="middle"
        dominantBaseline="middle"
        className={`font-mono ${near ? "text-[3px]" : "text-[10px]"} ${selected ? "fill-navy" : "fill-white"}`}
      >
        {building.id.toUpperCase()}
        {name.map((line) => (
          <tspan key={line} x={x} dy="3.2" className="font-sans text-[2.6px] font-medium">
            {` ${line}`}
          </tspan>
        ))}
      </text>
    </a>
  );
}

/** A room in the open, beside its building. */
function Outdoor({
  address,
  name,
  box,
  selected,
  near,
}: {
  address: string;
  name: string;
  box: Box;
  selected: boolean;
  near: boolean;
}) {
  const [x, y] = toMap(box.centre);
  return (
    <a href={`#${address}`} className="group outline-none" aria-label={name}>
      <title>{name}</title>
      <polygon
        points={outline(box)}
        vectorEffect="non-scaling-stroke"
        strokeDasharray="5 4"
        className={`transition-colors group-hover:stroke-white group-focus-visible:stroke-white ${
          selected ? "fill-lit stroke-lit" : "fill-[#1a3a4a] stroke-cyan/60"
        }`}
      />
      {near && (
        <text
          x={x}
          y={y}
          textAnchor="middle"
          dominantBaseline="middle"
          className={`text-[2.6px] font-medium ${selected ? "fill-navy" : "fill-white"}`}
        >
          {name}
        </text>
      )}
    </a>
  );
}
