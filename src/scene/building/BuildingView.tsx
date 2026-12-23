"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  BufferAttribute,
  Vector3,
  type BufferGeometry,
  type Mesh,
  type MeshLambertMaterial,
} from "three";
import type { Part } from "@/city/kit/types";
import { floorId } from "@/city/places";
import { callButton, type Elevator } from "@/sim/elevator/elevator";
import type { Game } from "@/sim/game";
import type { Exhibit } from "@/sim/interaction/exhibits";
import { partOf, type PlacedBuilding } from "@/sim/levels/level";
import { clamp, place, vec } from "@/sim/space";
import { PER_BOX } from "@/scene/boxes";
import { StillParts } from "@/scene/exhibits/StillParts";
import { plantSurface } from "@/scene/foliage/surface";
import { isCalm } from "@/scene/motion";
import { madeBoxes, type MadeBox } from "@/scene/materials/boxes";
import { fineWindows } from "@/scene/materials/fine";
import { useRoomLight } from "@/scene/materials/useRoomLight";
import { joined, paintedBoxes } from "@/scene/paint";
import { baseSkin, type Skin } from "@/scene/skins/base";
import type { Where } from "@/scene/sky/air";
import { useStands } from "@/scene/sky/stands";
import { ORDER, signSurface, surfacesOf, veilSurface } from "@/scene/surfaces";
import { Elevators } from "./Elevators";
import { furnitureParts, plantsGeometry } from "./models";
import { signSheet } from "./signs";

const MODELS = "/assets/models/objects.glb";

const UP = new Vector3(0, 1, 0);

/** Seconds that the windows need to become clear, or dark again. */
const FADE = 0.6;

/** One shape for some boxes, with as much in it as the surfaces of the skin want to know. */
const shapeOf = (boxes: MadeBox[], { isFine }: Skin) =>
  isFine ? madeBoxes(boxes) : paintedBoxes(boxes);

/** The visible boxes of a building, in the city, with their colours. */
function boxesOf(
  { layout, ground }: PlacedBuilding,
  skin: Skin,
  wanted: (part: Part) => boolean,
): { solid: MadeBox[]; clear: MadeBox[] } {
  const { accent } = layout.building.robot;
  const boxes = layout.parts
    .filter((part) => !part.unseen && wanted(part))
    .map(({ material, at, size, heading = 0, slope }): MadeBox => {
      const { glows, ...look } =
        material === "accent" ? { colour: accent, glows: 0 } : skin.materials[material];
      return {
        ...look,
        at: place(at, ground.at, ground.heading),
        size,
        heading: heading + ground.heading,
        ...(slope !== undefined && { slope }),
        ...(glows && { shines: glows }),
      };
    });
  const isClear = ({ opacity = 1 }: MadeBox) => opacity < 1;
  return { solid: boxes.filter((box) => !isClear(box)), clear: boxes.filter(isClear) };
}

/** Whether somebody looks through this into the ground floor, and not into a floor above it. */
const isLow = ({ layout }: PlacedBuilding, { at }: Pick<Part, "at">) =>
  at.y < (layout.levels[1] ?? layout.roof);

/** A window with a room behind it. Its colour is never seen: it is the number from which the room is made. */
const windowAt = ({ x, y, z }: Part["at"]) => {
  const part = (by: number) =>
    Math.abs(Math.sin(x * 12.99 + y * 78.23 + z * 37.72 + by) * 43758.5) % 1;
  const two = () => Math.round(part(1) * 255);
  const hex = (value: number) => value.toString(16).padStart(2, "0");
  return {
    grain: "window" as const,
    colour: `#${hex(two())}${hex(Math.round(part(2) * 255))}${hex(Math.round(part(3) * 255))}`,
  };
};

/**
 * What closes the openings of a building while there is nothing behind them: windows in which nobody can look,
 * the entrance with its leaves, and a shade in the rooms with an open side.
 */
function blindsOf(building: PlacedBuilding, skin: Skin) {
  const { layout, ground } = building;
  const { blinds, materials } = skin;
  const world = (part: Pick<Part, "at" | "size" | "heading">, colour: string): MadeBox => ({
    colour,
    ...(skin.isFine && { grain: "metal" as const, metal: 0.85 }),
    at: place(part.at, ground.at, ground.heading),
    size: part.size,
    heading: (part.heading ?? 0) + ground.heading,
  });
  const panes = layout.parts
    .filter(({ level, material, unseen }) => level === "shell" && (material === "glass" || unseen))
    .map((part, i) => ({
      low: isLow(building, part),
      box: {
        ...world(part, part.unseen ? blinds.shade : blinds.panes[(i * 7) % blinds.panes.length]!),
        ...(skin.isFine && windowAt(part.at)),
        // At night somebody still works behind most of them.
        shines: part.unseen ? 0.25 : ([0.9, 0, 0.75, 0.6, 0.12, 0.95, 0.7][(i * 5) % 7] ?? 0),
      },
    }));
  const doors = layout.doors
    .filter(({ kind }) => kind === "entrance" || kind === "side")
    .flatMap(({ at, heading, width, height }) => {
      const leaf = (x: number, y: number, w: number, h: number, thick: number, colour: string) =>
        world({ at: place(vec(x, y, 0), at, heading), size: vec(w, h, thick), heading }, colour);
      const frame = materials.trim.colour;
      return [
        {
          ...leaf(0, height / 2, width, height, 0.03, blinds.panes[0]!),
          ...(skin.isFine && windowAt(at)),
        },
        ...[-width / 2 + 0.05, -0.05, 0.05, width / 2 - 0.05].map((x) =>
          leaf(x, height / 2, 0.09, height, 0.07, frame),
        ),
        leaf(0, 0.05, width, 0.1, 0.07, frame),
        leaf(0, height - 0.05, width, 0.1, 0.07, frame),
      ];
    });
  return {
    low: [...panes.filter(({ low }) => low).map(({ box }) => box), ...doors],
    high: panes.filter(({ low }) => !low).map(({ box }) => box),
  };
}

function useFreed(geometry: BufferGeometry) {
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

/** What stands for ever: one draw call, and one more for its shadow. */
function Solid({
  make,
  order,
  boxes = Infinity,
  surface = "matte",
  skin,
}: {
  make: () => BufferGeometry;
  /** When it is drawn, asked before every picture. */
  order: () => number;
  /** Only the first so many boxes of the shape. */
  boxes?: number;
  /** `outer` and `windows` have the light of the street, and their shadow falls on the whole city. */
  surface?: "matte" | "walls" | "outer" | "windows";
  skin: Skin;
}) {
  const geometry = useFreed(useMemo(() => make(), [make]));
  const mesh = useRef<Mesh>(null);
  useFrame(() => {
    if (mesh.current) mesh.current.renderOrder = order();
  });
  useStands(mesh, geometry, surface === "outer" || surface === "windows");
  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      geometry-drawRange-count={boxes * PER_BOX}
      material={surfacesOf(skin)[surface]}
      castShadow
      receiveShadow
    />
  );
}

function Clear({ boxes, skin }: { boxes: MadeBox[]; skin: Skin }) {
  const geometry = useFreed(useMemo(() => shapeOf(boxes, skin), [boxes, skin]));
  if (!boxes.length) return null;
  return <mesh geometry={geometry} material={surfacesOf(skin).glass} renderOrder={1} />;
}

function Labels({ sheet, where }: { sheet: ReturnType<typeof signSheet>; where: Where }) {
  const surface = useMemo(() => signSurface(sheet.texture, where), [sheet, where]);
  useEffect(() => () => surface.dispose(), [surface]);
  return <mesh geometry={sheet.geometry} material={surface} />;
}

/** The signs of a building that hang on these floors. */
function Signs({
  building: { layout, ground },
  levels,
  skin,
}: {
  building: PlacedBuilding;
  levels: number[];
  skin: Skin;
}) {
  const sheet = useMemo(() => {
    const signs = layout.signs.filter(({ level }) => level !== "shell" && levels.includes(level));
    return signSheet(
      signs.map((sign) => ({ sign, ground })),
      skin,
    );
  }, [layout, ground, levels, skin]);
  useEffect(
    () => () => {
      sheet.geometry.dispose();
      sheet.texture.dispose();
    },
    [sheet],
  );
  return <Labels sheet={sheet} where="inside" />;
}

type FloorProps = {
  building: PlacedBuilding;
  level: number;
  boxes: MadeBox[];
  order: () => number;
  skin: Skin;
};

/** The walls of a floor together with the furniture in them. */
function Furnished({ building, level, boxes, order, skin }: FloorProps) {
  const { scene } = useGLTF(MODELS, false, false);
  const { walls, make } = useMemo(() => {
    const furniture = () => {
      const pieces = building.layout.furniture.filter((piece) => piece.level === level);
      return furnitureParts(scene, pieces, building, skin);
    };
    return {
      // Fine walls and furniture have different programs, so they are two shapes.
      walls: skin.isFine ? () => shapeOf(boxes, skin) : null,
      make: () => joined(skin.isFine ? furniture() : [shapeOf(boxes, skin), ...furniture()]),
    };
  }, [building, level, boxes, scene, skin]);
  return (
    <>
      {walls && <Solid make={walls} order={order} surface="walls" skin={skin} />}
      <Solid make={make} order={order} skin={skin} />
      <Plants building={building} level={level} />
    </>
  );
}

/** All plants on a floor share one surface: the one for leaves, with the light of a room. */
const leaves = plantSurface("inside");
function Plants({ building, level }: Pick<FloorProps, "building" | "level">) {
  const geometry = useMemo(
    () =>
      plantsGeometry(
        building.layout.furniture.filter((piece) => piece.level === level),
        building,
      ),
    [building, level],
  );
  const mesh = useRef<Mesh>(null);
  useStands(mesh, geometry);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  if (!geometry) return null;
  return <mesh ref={mesh} geometry={geometry} material={leaves} castShadow receiveShadow />;
}

/**
 * One floor. The floor where the eye is comes before those above and below it, which it hides almost completely:
 * the graphics card then has nothing to do for them.
 */
function Floor({
  building,
  level,
  elevators,
  skin,
}: Pick<FloorProps, "building" | "level" | "skin"> & { elevators: Elevator[] }) {
  const camera = useThree((state) => state.camera);
  const { layout, ground } = building;
  const boxes = useMemo(
    () => [
      // What is put on a wall or a floor comes later in the plan than they do, and hides a part of them. Drawn first, it
      // saves the graphics card the work on that part.
      ...boxesOf(building, skin, (part) => part.level === level).solid.reverse(),
      // The plates behind the buttons that call an elevator.
      ...elevators.map(({ spot }) => ({
        colour: skin.materials.trim.colour,
        at: place(
          callButton(spot),
          vec(spot.at.x, spot.floors.find((floor) => floor.level === level)!.y, spot.at.z),
          spot.heading,
        ),
        size: vec(0.16, 0.3, 0.04),
        heading: spot.heading,
      })),
    ],
    [building, level, elevators, skin],
  );
  const walls = useMemo(() => () => shapeOf(boxes, skin), [boxes, skin]);
  const order = () => {
    const height = camera.position.y - ground.at.y;
    const here = Math.max(
      0,
      layout.levels.findLastIndex((y) => y <= height),
    );
    return ORDER.inside + Math.abs(here - level) / 100;
  };
  return (
    // The walls do not wait for the file with the furniture.
    <Suspense fallback={<Solid make={walls} order={order} surface="walls" skin={skin} />}>
      <Furnished {...{ building, level, boxes, order, skin }} />
    </Suspense>
  );
}

/** What is on some floors besides their walls: glass, signs, and the still parts of the exhibits. */
function Extras({
  building,
  levels,
  exhibits,
  skin,
}: {
  building: PlacedBuilding;
  levels: number[];
  exhibits: Exhibit[];
  skin: Skin;
}) {
  const hasGround = levels.includes(0);
  const clear = useMemo(
    () =>
      boxesOf(building, skin, (part) =>
        part.level === "shell"
          ? isLow(building, part) === hasGround
          : levels.includes(part.level as number),
      ).clear,
    [building, levels, hasGround, skin],
  );
  const mine = useMemo(() => {
    const { id } = building.layout.building;
    return exhibits.filter((one) => levels.some((level) => partOf(floorId(id, level))(one)));
  }, [building, levels, exhibits]);
  return (
    <>
      <Clear boxes={clear} skin={skin} />
      <Signs building={building} levels={levels} skin={skin} />
      <StillParts exhibits={mine} skin={skin} />
    </>
  );
}

/** Dark windows that become clear, or clear ones that become dark. */
function Veil({
  boxes,
  amount,
  skin,
}: {
  boxes: MadeBox[];
  skin: Skin;
  /** From 0, clear, to 1. */
  amount: () => number;
}) {
  const geometry = useFreed(useMemo(() => shapeOf(boxes, skin), [boxes, skin]));
  const mesh = useRef<Mesh>(null);
  // Each building fades by itself.
  const own = useMemo(() => (skin.isFine ? fineWindows({ fades: true }) : veilSurface()), [skin]);
  useEffect(() => () => own.dispose(), [own]);
  useFrame(() => {
    if (mesh.current) (mesh.current.material as MeshLambertMaterial).opacity = amount();
  });
  return <mesh ref={mesh} geometry={geometry} material={own} />;
}

/** Whether the windows of a part are dark. They change slowly, once everything behind them is there. */
function useBlinds(isLoaded: boolean) {
  const [phase, setPhase] = useState<"dark" | "changing" | "clear">("dark");
  const amount = useRef(1);
  useFrame((_, delta) => {
    if (amount.current === (isLoaded ? 0 : 1)) return;
    const step = isCalm() ? 1 : delta / FADE;
    amount.current = clamp(amount.current + (isLoaded ? -step : step), 0, 1);
    setPhase(amount.current === 1 ? "dark" : amount.current === 0 ? "clear" : "changing");
  });
  return { phase, amount };
}

/** The floors of a building that are loaded, as a list that is new only when it changes. */
function useLoaded({ streaming }: Game, { layout }: PlacedBuilding) {
  const [loaded, setLoaded] = useState<number[]>([]);
  useFrame(() => {
    const now = layout.levels.flatMap((_, level) =>
      streaming.shown.includes(floorId(layout.building.id, level)) ? [level] : [],
    );
    setLoaded((last) => (last.join() === now.join() ? last : now));
  });
  return loaded;
}

const GROUND = [0];

/** Marks the sides of a shell that look into its rooms. Its boxes have four points for each side. */
function withRooms(shape: BufferGeometry, { layout, ground }: PlacedBuilding) {
  const { size } = layout.building;
  const [points, normals] = [shape.getAttribute("position"), shape.getAttribute("normal")];
  const room = new Uint8Array(points.count);
  const middle = new Vector3();
  const one = new Vector3();
  for (let first = 0; first < points.count; first += 4) {
    middle.set(0, 0, 0);
    for (let i = 0; i < 4; i++) middle.add(one.fromBufferAttribute(points, first + i));
    middle.multiplyScalar(0.25).addScaledVector(one.fromBufferAttribute(normals, first), 0.2);
    middle.sub(ground.at).applyAxisAngle(UP, -ground.heading);
    const isIn =
      Math.abs(middle.x) < size.width / 2 &&
      Math.abs(middle.z) < size.depth / 2 &&
      middle.y > 0 &&
      middle.y < layout.roof;
    if (isIn) room.fill(255, first, first + 4);
  }
  shape.setAttribute("room", new BufferAttribute(room, 1, true));
  return shape;
}

/** The outside of a building. Behind its dark windows there is nothing. */
function Outside({
  building,
  skin,
  clear = "none",
}: {
  building: PlacedBuilding;
  skin: Skin;
  /** Which windows are not dark. */
  clear?: "none" | "ground floor" | "all";
}) {
  const { make, windows, solid, high } = useMemo(() => {
    const { solid } = boxesOf(building, skin, ({ level }) => level === "shell");
    const blinds = blindsOf(building, skin);
    // In this order, so that a part of the list is enough when some windows are clear.
    const panes = [...blinds.high, ...blinds.low];
    return {
      solid: skin.isFine ? 0 : solid.length,
      high: blinds.high.length,
      make: () => withRooms(shapeOf(skin.isFine ? solid : [...solid, ...panes], skin), building),
      // Fine windows have a program of their own.
      windows: skin.isFine ? () => shapeOf(panes, skin) : null,
    };
  }, [building, skin]);
  const boxes = { none: Infinity, "ground floor": solid + high, all: solid }[clear];
  const order = () => ORDER.shell;
  return (
    <>
      <Solid make={make} {...(!windows && { boxes })} order={order} surface="outer" skin={skin} />
      {windows && clear !== "all" && (
        <Solid make={windows} boxes={boxes} order={order} surface="windows" skin={skin} />
      )}
    </>
  );
}

/** A building that nobody can enter yet. */
export const ClosedBuilding = Outside;

/** A building with everything in it that is loaded. */
export function OpenBuilding({
  building,
  game,
  skin,
}: {
  building: PlacedBuilding;
  game: Game;
  skin: Skin;
}) {
  const { layout } = building;
  const { id } = layout.building;
  const loaded = useLoaded(game, building);
  useRoomLight(building);
  const elevators = useMemo(
    () => game.elevators.filter(({ spot }) => partOf(id)(spot)),
    [game, id],
  );
  const blinds = useMemo(() => blindsOf(building, skin), [building, skin]);
  const upper = useMemo(() => layout.levels.map((_, level) => level).slice(1), [layout]);

  const low = useBlinds(loaded.includes(0));
  const high = useBlinds(loaded.length === layout.levels.length);
  const clear = high.phase !== "dark" ? "all" : low.phase !== "dark" ? "ground floor" : "none";
  // What was behind a window stays until the window is dark.
  const floors = layout.levels.flatMap((_, level) =>
    loaded.includes(level) || (level ? high : low).phase === "changing" ? [level] : [],
  );
  return (
    <>
      <group name="shell">
        <Outside building={building} skin={skin} clear={clear} />
        {low.phase === "changing" && (
          <Veil boxes={blinds.low} amount={() => low.amount.current} skin={skin} />
        )}
        {high.phase === "changing" && (
          <Veil boxes={blinds.high} amount={() => high.amount.current} skin={skin} />
        )}
      </group>
      <group name="interior">
        {floors.map((level) => (
          <Floor key={level} {...{ building, level, elevators, skin }} />
        ))}
        {low.phase !== "dark" && (
          <Extras building={building} levels={GROUND} exhibits={game.exhibits.all} skin={skin} />
        )}
        {high.phase !== "dark" && (
          <Extras building={building} levels={upper} exhibits={game.exhibits.all} skin={skin} />
        )}
      </group>
      {/* From the street the cabins are behind their doors. */}
      {high.phase !== "dark" && (
        <group name="elevators">
          <Elevators game={game} elevators={elevators} skin={skin} />
        </group>
      )}
    </>
  );
}

/** The names of all buildings: one picture and one draw call for the whole city. */
export function Names({
  buildings,
  skinOf,
}: {
  buildings: PlacedBuilding[];
  /** Each name has the look of its building. */
  skinOf: (id: string) => Skin;
}) {
  const sheet = useMemo(
    () =>
      signSheet(
        buildings.flatMap(({ layout, ground }) =>
          layout.signs
            .filter(({ level }) => level === "shell")
            .map((sign) => ({ sign, ground, colours: skinOf(layout.building.id).signs })),
        ),
        baseSkin,
      ),
    [buildings, skinOf],
  );
  useEffect(
    () => () => {
      sheet.geometry.dispose();
      sheet.texture.dispose();
    },
    [sheet],
  );
  return <Labels sheet={sheet} where="outside" />;
}

useGLTF.preload(MODELS, false, false);
