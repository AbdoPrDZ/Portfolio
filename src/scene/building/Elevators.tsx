"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  BufferGeometry,
  CanvasTexture,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  SRGBColorSpace,
  Vector3,
  type Group,
} from "three";
import { callButton, CABIN, type Elevator, type ElevatorPlace } from "@/sim/elevator/elevator";
import type { Game } from "@/sim/game";
import { place, vec, type Vec3 } from "@/sim/space";
import { paintedBoxes, type PaintedBox } from "@/scene/paint";
import type { Skin } from "@/scene/skins/base";
import { surfacesOf } from "@/scene/surfaces";

/** The boxes of a cabin, around the middle of its floor. It is a little smaller than its shaft. */
function cabinOf({ width, depth, door }: ElevatorPlace, { elevator }: Skin): PaintedBox[] {
  const [w, d, h] = [width - 0.06, depth - 0.06, CABIN.height];
  const [x, z] = [w / 2 - 0.02, d / 2 - 0.02];
  const post = (w - door.width) / 2;
  const front = depth / 2 - 0.1;
  const { inner, floor, metal, trim } = elevator.cabin;
  const box = (look: PaintedBox | { colour: string }, at: Vec3, size: Vec3): PaintedBox => ({
    ...look,
    at,
    size,
  });
  return [
    box(inner, vec(-x, h / 2, 0), vec(0.04, h, d)),
    box(inner, vec(x, h / 2, 0), vec(0.04, h, d)),
    box(inner, vec(0, h / 2, -z), vec(w, h, 0.04)),
    box(inner, vec(0, h + 0.03, 0), vec(w, 0.06, d)),
    ...[-1, 1].map((side) =>
      box(inner, vec(side * (door.width / 2 + post / 2), h / 2, front), vec(post, h, 0.05)),
    ),
    box(inner, vec(0, (door.height + h) / 2, front), vec(door.width, h - door.height, 0.05)),
    box(floor, vec(0, -0.04, 0.02), vec(w, 0.08, d + 0.03)),
    box(metal, vec(0, 0.95, -z + 0.08), vec(w - 0.3, 0.05, 0.05)),
    box(metal, vec(-x + 0.08, 0.95, -0.1), vec(0.05, 0.05, d - 0.6)),
    box(metal, vec(x - 0.08, 0.95, -0.1), vec(0.05, 0.05, d - 0.6)),
    box(metal, vec(0, 0.06, -z + 0.03), vec(w, 0.12, 0.03)),
    box(trim, vec(door.width / 2 + post / 2, 1.3, front - 0.035), vec(0.24, 0.62, 0.03)),
    box(trim, vec(0, (door.height + h) / 2, front - 0.03), vec(0.62, 0.19, 0.03)),
  ];
}

const DISPLAY = { outside: { width: 0.62, height: 0.31 }, inside: { width: 0.36, height: 0.18 } };
const LIGHT = 0.09;
const CELL = { width: 128, height: 64 };
const ARROWS = ["", "▲", "▼"] as const;
/** The last row of the picture has plain colours. */
const PLAIN = ["lamp", "button", "called"] as const;

/**
 * Everything that shines in the elevators of a building, in one picture: every number with every arrow, the
 * lamp, and the button in its two colours.
 */
function lightSheet(floors: number, colours: Skin["elevator"]) {
  const [columns, rows] = [Math.max(floors, PLAIN.length), ARROWS.length + 1];
  const canvas = document.createElement("canvas");
  canvas.width = CELL.width * columns;
  canvas.height = CELL.height * rows;
  const paint = canvas.getContext("2d")!;
  paint.fillStyle = colours.display;
  paint.fillRect(0, 0, canvas.width, canvas.height);
  paint.fillStyle = colours.digits;
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  const font = getComputedStyle(document.body).fontFamily;
  ARROWS.forEach((arrow, row) => {
    for (let level = 0; level < floors; level++) {
      const [x, y] = [(level + 0.5) * CELL.width, (row + 0.54) * CELL.height];
      paint.font = `700 46px ${font}`;
      paint.fillText(`${level}`, arrow ? x + 20 : x, y);
      paint.font = `28px ${font}`;
      if (arrow) paint.fillText(arrow, x - 26, y);
    }
  });
  PLAIN.forEach((name, i) => {
    paint.fillStyle = colours[name];
    paint.fillRect(i * CELL.width, ARROWS.length * CELL.height, CELL.width, CELL.height);
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;

  /** The part of the picture for a cell, a little smaller than it, so no neighbour shines through. */
  const cell = (column: number, row: number) => {
    const edge = 0.02;
    return {
      u0: (column + edge) / columns,
      u1: (column + 1 - edge) / columns,
      v0: 1 - (row + 1 - edge) / rows,
      v1: 1 - (row + edge) / rows,
    };
  };
  return {
    texture,
    number: (level: number, arrow: number) => cell(level, arrow),
    plain: (name: (typeof PLAIN)[number]) => cell(PLAIN.indexOf(name), ARROWS.length),
  };
}
type Sheet = ReturnType<typeof lightSheet>;
type Cell = ReturnType<Sheet["plain"]>;

type Plate = { at: Vec3; heading?: number; pitch?: number; width: number; height: number };

/** Flat signs in one shape. Which part of the picture each of them shows can change. */
function plates(spots: Plate[]) {
  const positions: number[] = [];
  const index: number[] = [];
  const corner = new Vector3();
  const matrix = new Matrix4();
  for (const { at, heading = 0, pitch = 0, width, height } of spots) {
    const first = positions.length / 3;
    matrix.makeRotationFromEuler(new Euler(pitch, heading, 0, "YXZ")).setPosition(at.x, at.y, at.z);
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      corner.set((u * width) / 2, (v * height) / 2, 0).applyMatrix4(matrix);
      positions.push(...corner.toArray());
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(new Float32Array(spots.length * 8), 2));
  geometry.setIndex(index);

  const shown: Cell[] = [];
  return {
    geometry,
    show(i: number, cell: Cell) {
      const last = shown[i];
      if (last && last.u0 === cell.u0 && last.v0 === cell.v0) return;
      shown[i] = cell;
      const uv = geometry.getAttribute("uv");
      const { u0, u1, v0, v1 } = cell;
      uv.setXY(i * 4, u0, v0);
      uv.setXY(i * 4 + 1, u1, v0);
      uv.setXY(i * 4 + 2, u1, v1);
      uv.setXY(i * 4 + 3, u0, v1);
      uv.needsUpdate = true;
    },
  };
}

/** What the displays of an elevator say now. */
function numberOf(elevator: Elevator, sheet: Sheet) {
  const { state, view, spot } = elevator;
  const now = view(1);
  const way = state === "moving" ? Math.sign(spot.floors[now.floor]!.y - now.y) : 0;
  const level = spot.floors.findIndex((floor) => floor.level === elevator.level);
  return sheet.number(level, way > 0 ? 1 : way < 0 ? 2 : 0);
}

/** One cabin with its lamp and its display. */
function Cabin({
  game,
  elevator,
  sheet,
  skin,
}: {
  game: Game;
  elevator: Elevator;
  sheet: Sheet;
  skin: Skin;
}) {
  const group = useRef<Group>(null);
  const { spot } = elevator;
  const made = useMemo(() => {
    const { width, depth, door } = spot;
    const lights = plates([
      {
        at: vec(0, (door.height + CABIN.height) / 2, depth / 2 - 0.15),
        heading: Math.PI,
        ...DISPLAY.inside,
      },
      {
        at: vec(0, CABIN.height - 0.02, -0.05),
        pitch: Math.PI / 2,
        width: (width - 0.06) * 0.62,
        height: (depth - 0.06) * 0.55,
      },
    ]);
    lights.show(1, sheet.plain("lamp"));
    return { room: paintedBoxes(cabinOf(spot, skin)), lights };
  }, [spot, sheet, skin]);
  useEffect(
    () => () => {
      made.room.dispose();
      made.lights.geometry.dispose();
    },
    [made],
  );
  useFrame(() => {
    if (group.current) group.current.position.y = elevator.view(game.between).y;
    made.lights.show(0, numberOf(elevator, sheet));
  });
  return (
    <group ref={group} position={[spot.at.x, 0, spot.at.z]} rotation-y={spot.heading}>
      <mesh geometry={made.room} material={surfacesOf(skin).satin} receiveShadow />
      <mesh geometry={made.lights.geometry}>
        <meshBasicMaterial map={sheet.texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

/**
 * The cabins of a building, the displays over their doors and the buttons that call them. The doors themselves
 * are with all other doors.
 */
export function Elevators({
  game,
  elevators,
  skin,
}: {
  game: Game;
  elevators: Elevator[];
  skin: Skin;
}) {
  const floors = Math.max(0, ...elevators.map(({ spot }) => spot.floors.length));
  const sheet = useMemo(() => lightSheet(floors, skin.elevator), [floors, skin]);
  useEffect(() => () => sheet.texture.dispose(), [sheet]);
  // First the displays of all doors, then their buttons.
  const landings = useMemo(
    () =>
      elevators.flatMap((elevator) => elevator.spot.floors.map((floor) => ({ elevator, floor }))),
    [elevators],
  );
  const outside = useMemo(() => {
    const on = (kind: "display" | "button") =>
      landings.map(({ elevator: { spot }, floor }): Plate => {
        const button = callButton(spot);
        const local =
          kind === "display"
            ? vec(0, spot.door.height + 0.26, spot.depth / 2 + 0.235)
            : vec(button.x, button.y, button.z + 0.03);
        return {
          at: place(local, vec(spot.at.x, floor.y, spot.at.z), spot.heading),
          heading: spot.heading,
          ...(kind === "display" ? DISPLAY.outside : { width: LIGHT, height: LIGHT }),
        };
      });
    return plates([...on("display"), ...on("button")]);
  }, [landings]);
  useEffect(() => () => outside.geometry.dispose(), [outside]);

  useFrame(() => {
    landings.forEach(({ elevator, floor }, i) => {
      outside.show(i, numberOf(elevator, sheet));
      const isCalled = elevator.going.includes(floor.level);
      outside.show(landings.length + i, sheet.plain(isCalled ? "called" : "button"));
    });
  });

  if (!elevators.length) return null;
  return (
    <>
      {elevators.map((elevator) => (
        <Cabin key={elevator.spot.id} {...{ game, elevator, sheet, skin }} />
      ))}
      <mesh geometry={outside.geometry}>
        <meshBasicMaterial map={sheet.texture} toneMapped={false} />
      </mesh>
    </>
  );
}
