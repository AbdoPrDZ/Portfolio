"use client";

import { useMemo } from "react";
import { BoxGeometry, IcosahedronGeometry, Vector3 } from "three";
import type { ShowOf } from "@/content/schema";
import { mix } from "@/sim/space";
import type { ExhibitPlace } from "@/sim/interaction/exhibits";
import { Many, type One } from "@/scene/Many";
import { isCalm } from "@/scene/motion";
import { painted, type Shape } from "@/scene/paint";
import type { Skin } from "@/scene/skins/base";
import type { ExhibitProps } from "./parts";

type Stations = ShowOf<"flow-line">["stations"];
type CircuitPart = NonNullable<Stations[number]["part"]>;
type Point = { x: number; z: number };

/** The stage of the circuit, the height of its wire, and where that runs: before the parts' backs and behind them. */
const STAGE = { high: 0.24, front: 1.3, back: -1.2 };
const WIRE = { y: 0.72, front: 0.32, back: -0.72, beyond: 0.5 };
/** Current and voltage as two columns before each part. */
const COLUMNS = { z: 1.02, apart: 0.1, high: 0.62 };
export const VOLTAGE = "#f0892a";
/** Seconds for one time forward and back, and how far the charges move, in metres. */
const WAVE = { lasts: 4, far: 0.42 };
const CHARGES = 46;
/** When the voltage of each part is highest, measured in quarters of a wave before the current. */
const EARLY: Record<CircuitPart, number> = { source: 0, resistor: 0, coil: 1, capacitor: -1 };

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/** Whether this flow line is a circuit with large parts. */
export const isCircuit = ({ content }: Pick<ExhibitPlace, "content">) =>
  content.show?.type === "flow-line" && content.show.stations.every(({ part }) => part);

/** The middle of station `i`. The board above has its names at the same places. */
export const stationAt = (width: number, count: number, i: number) =>
  (i - (count - 1) / 2) * ((width - 1.35) / (count - 1));

/** The wire as a way: along the front past every part, and back behind them. */
function wireOf(width: number, count: number) {
  const end = stationAt(width, count, count - 1) + WIRE.beyond;
  const corners: Point[] = [
    { x: -end, z: WIRE.front },
    { x: end, z: WIRE.front },
    { x: end, z: WIRE.back },
    { x: -end, z: WIRE.back },
  ];
  const sides = corners.map((from, i) => {
    const to = corners[(i + 1) % corners.length]!;
    return { from, to, long: Math.hypot(to.x - from.x, to.z - from.z) };
  });
  const long = sides.reduce((sum, side) => sum + side.long, 0);
  return {
    long,
    corners,
    sides,
    at(distance: number): Point {
      let left = ((distance % long) + long) % long;
      for (const { from, to, long: here } of sides) {
        if (left <= here) {
          return { x: mix(from.x, to.x, left / here), z: mix(from.z, to.z, left / here) };
        }
        left -= here;
      }
      return corners[0]!;
    },
  };
}

/** One part, around the wire that goes through its middle. */
function partShapes(part: CircuitPart, skin: Skin): Shape[] {
  const { frame, board } = skin.exhibits;
  const along = (
    wide: number,
    long: number,
    x: number,
    colour: string,
    turn: [number, number, number] = [0, 0, Math.PI / 2],
  ): Shape => ({
    is: "cylinder",
    at: [x, 0, 0],
    size: [wide, long, wide],
    turn,
    round: 32,
    colour,
  });
  const foot = (x: number, high: number): Shape => ({
    at: [x, -(WIRE.y - STAGE.high) + high / 2, 0],
    size: [0.1, high, 0.34],
    colour: frame,
  });
  const free = WIRE.y - STAGE.high;
  switch (part) {
    case "source":
      return [
        { ...along(0.96, 0.34, 0, frame, [Math.PI / 2, 0, 0]) },
        { ...along(0.84, 0.36, 0, board, [Math.PI / 2, 0, 0]) },
        // The sign of a source that changes its direction: one wave.
        ...range(15).map((i): Shape => {
          const [a, b] = [i / 15, (i + 1) / 15].map((t) => ({
            x: (t - 0.5) * 0.52,
            y: Math.sin(t * Math.PI * 2) * 0.15,
          })) as [{ x: number; y: number }, { x: number; y: number }];
          return {
            at: [(a.x + b.x) / 2, (a.y + b.y) / 2, 0.19],
            size: [Math.hypot(b.x - a.x, b.y - a.y) + 0.03, 0.05, 0.03],
            turn: [0, 0, Math.atan2(b.y - a.y, b.x - a.x)],
            colour: skin.exhibits.accent,
          };
        }),
        { at: [0, -free + 0.05, 0], size: [0.62, 0.1, 0.44], colour: frame },
      ];
    case "resistor":
      return [
        along(0.4, 0.96, 0, "#e3c690"),
        ...[-0.4, 0.4].map((x) => along(0.5, 0.24, x, "#e3c690")),
        // Brown, black, red and gold: one thousand ohms.
        along(0.51, 0.08, -0.4, "#6d3516"),
        along(0.41, 0.09, -0.16, "#17181b"),
        along(0.41, 0.09, 0.04, "#c42a1f"),
        along(0.51, 0.08, 0.4, "#c79d35"),
        ...[-0.4, 0.4].map((x) => foot(x, free - 0.24)),
      ];
    case "coil":
      return [
        along(0.36, 1.16, 0, "#3b414c"),
        ...range(12).map((i) =>
          along(0.6, 0.062, (i - 5.5) * 0.084, i % 2 ? "#c8703a" : "#b8602c", [
            0,
            0.09,
            Math.PI / 2,
          ]),
        ),
        ...[-0.54, 0.54].map((x) => along(0.66, 0.05, x, "#22262e")),
        ...[-0.54, 0.54].map((x) => foot(x, free - 0.3)),
      ];
    case "capacitor":
      return [
        {
          is: "cylinder",
          at: [0, 0.02, 0],
          size: [0.68, 0.98, 0.68],
          round: 36,
          colour: "#1f4fae",
        },
        { is: "cylinder", at: [0, 0.515, 0], size: [0.6, 0.02, 0.6], round: 36, colour: "#ccd3dd" },
        {
          is: "cylinder",
          at: [0, -0.46, 0],
          size: [0.72, 0.05, 0.72],
          round: 36,
          colour: "#173b83",
        },
        // The pale side with its signs is where the minus is.
        ...range(5).map((i): Shape => ({
          at: [0.15, -0.34 + i * 0.18, 0.298],
          size: [0.12, 0.17, 0.04],
          turn: [0, 0.46, 0],
          colour: "#dfe8f7",
        })),
        ...range(3).map((i): Shape => ({
          at: [0.154, -0.25 + i * 0.27, 0.307],
          size: [0.07, 0.022, 0.04],
          turn: [0, 0.46, 0],
          colour: "#1f4fae",
        })),
      ];
  }
}

/** What of a circuit never moves: its stage, its wire and its parts. `back` is the slab with the board. */
export function circuitStill(exhibit: ExhibitPlace, skin: Skin): Shape[] {
  const { width, content } = exhibit;
  const { stations } = content.show as ShowOf<"flow-line">;
  const { frame, stage } = skin.exhibits;
  const count = stations.length;
  const wire = wireOf(width, count);
  const deep = STAGE.front - STAGE.back;
  const middle = (STAGE.front + STAGE.back) / 2;
  return [
    {
      at: [0, STAGE.high / 2 - 0.02, middle],
      size: [width - 0.2, STAGE.high - 0.04, deep],
      colour: stage,
    },
    { at: [0, STAGE.high - 0.02, middle], size: [width - 0.1, 0.04, deep + 0.1], colour: frame },
    ...wire.sides.map(({ from, to, long }): Shape => ({
      is: "cylinder",
      at: [(from.x + to.x) / 2, WIRE.y, (from.z + to.z) / 2],
      size: [0.05, long + 0.05, 0.05],
      turn: from.z === to.z ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0],
      round: 12,
      colour: "#c4713c",
    })),
    ...wire.corners.map(({ x, z }): Shape => ({
      is: "cylinder",
      at: [x, (WIRE.y + STAGE.high) / 2 + 0.04, z],
      size: [0.09, WIRE.y - STAGE.high + 0.08, 0.09],
      round: 14,
      colour: frame,
    })),
    ...stations.flatMap(({ part }, i) =>
      partShapes(part!, skin).map((shape): Shape => ({
        ...shape,
        at: [
          shape.at[0] + stationAt(width, count, i),
          shape.at[1] + WIRE.y,
          shape.at[2] + WIRE.front,
        ],
      })),
    ),
    // Where the columns come out.
    ...stations.map((_, i): Shape => ({
      at: [stationAt(width, count, i), STAGE.high + 0.01, COLUMNS.z],
      size: [0.46, 0.04, 0.22],
      colour: frame,
    })),
  ];
}

const WHITE = { colour: "#ffffff" };
const size = new Vector3();

/** What moves in a circuit: its charges, the columns of current and voltage, and the light at one station. */
export function CircuitMoves({ exhibit, game, skin }: ExhibitProps) {
  const { width, machine, content } = exhibit;
  const { stations } = content.show as ShowOf<"flow-line">;
  const count = stations.length;
  const wire = useMemo(() => wireOf(width, count), [width, count]);
  const charge = useMemo(() => painted(new IcosahedronGeometry(0.05, 1), WHITE), []);
  const marker = useMemo(() => painted(new IcosahedronGeometry(0.12, 1), WHITE), []);
  const column = useMemo(
    () => painted(new BoxGeometry(0.13, 1, 0.13).translate(0, 0.5, 0), WHITE),
    [],
  );
  const { glow, accent } = skin.exhibits;
  /** Where the wave is now. With less movement it stands still at a place that shows the difference. */
  const wave = () => (isCalm() ? Math.PI / 5 : (game.exhibits.clock / WAVE.lasts) * Math.PI * 2);

  const mark = ({ matrix, colour }: One) => {
    const { way } = machine;
    const last = count - 1;
    const start = stationAt(width, count, 0) + wire.sides[0]!.long / 2;
    const here = (i: number) => start + (stationAt(width, count, i) - stationAt(width, count, 0));
    const back = Math.max(0, way - last);
    const at = wire.at(back ? mix(here(last), wire.long + here(0), back) : here(way));
    // It jumps over the parts, and runs on the wire between them.
    const part = back || way % 1;
    const y = mix(WIRE.y + 0.68, WIRE.y, Math.min(1, Math.sin(part * Math.PI) * 1.4));
    matrix.makeRotationY(game.exhibits.clock * 0.8).setPosition(at.x, y, at.z);
    colour.set(accent);
  };
  return (
    <>
      <Many
        count={CHARGES}
        shape={charge}
        surface="glow"
        skin={skin}
        each={(i, { matrix, colour }) => {
          // The current is how fast they move: so they are where its sum is.
          const at = wire.at((i / CHARGES) * wire.long - Math.cos(wave()) * WAVE.far);
          matrix.setPosition(at.x, WIRE.y, at.z);
          colour.set(glow);
        }}
      />
      <Many
        count={count * 2}
        shape={column}
        surface="glow"
        skin={skin}
        each={(i, { matrix, colour }) => {
          const station = Math.floor(i / 2);
          const isVoltage = i % 2 === 1;
          const early = isVoltage ? (EARLY[stations[station]!.part!] * Math.PI) / 2 : 0;
          const high = 0.03 + (0.5 + 0.5 * Math.sin(wave() + early)) * COLUMNS.high;
          matrix
            .scale(size.set(1, high, 1))
            .setPosition(
              stationAt(width, count, station) + (isVoltage ? 1 : -1) * COLUMNS.apart,
              STAGE.high + 0.03,
              COLUMNS.z,
            );
          colour.set(isVoltage ? VOLTAGE : glow);
        }}
      />
      <Many count={1} shape={marker} surface="glow" skin={skin} each={(_, one) => mark(one)} />
    </>
  );
}
