import type { Material, ObjectRole } from "@/city/kit/types";
import type { CarPart } from "@/scene/car/parts";
import type { Twig } from "@/scene/foliage/atlas";
import type { Paved, StreetRole } from "@/city/kit/land";

export type MaterialLook = {
  colour: string;
  /** Below 1 it can be seen through, and it throws no shadow. */
  opacity?: number;
};

export type ObjectLook = {
  model: string;
  scale: [number, number, number];
  /** The colours of its cover: leather, cloth or grass. Each building has one of them. */
  covers?: string[];
};

/** How everything looks. A layout names roles only, so another skin never moves a wall. */
export type Skin = {
  /** How rough each surface is, from 0 for a mirror to 1 for chalk. */
  surfaces: Record<"satin" | "clear", number>;
  /** The colour of `accent` is that of the robot of the building. */
  materials: Record<Exclude<Material, "accent">, MaterialLook>;
  /** The windows of a building while nobody can look in, and its rooms with an open side. */
  blinds: { panes: string[]; shade: string };
  /** The light in every room, from above and from below, by day and by night. */
  lamps: Record<"above" | "below", [number, number, number]>;
  /** The name of each model in the file with the objects, with its scale. `plant` is made in code. */
  objects: Record<Exclude<ObjectRole, "plant">, ObjectLook>;
  /** The pots of the plants in the rooms, and what is in them. */
  pot: { outside: string; earth: string };
  elevator: {
    cabin: Record<"inner" | "floor" | "metal" | "trim", MaterialLook>;
    lamp: string;
    display: string;
    digits: string;
    button: string;
    /** The button after somebody pressed it. */
    called: string;
  };
  exhibits: {
    board: string;
    text: string;
    /** Less important text. */
    quiet: string;
    line: string;
    /** The ground of a card. */
    soft: string;
    accent: string;
    accentText: string;
    good: string;
    bad: string;
    /** Frames and stands. */
    frame: string;
    stage: string;
    /** What moves and shines. */
    glow: string;
    off: string;
  };
  land: {
    grass: string;
    sand: string;
    rock: string;
    /** The ground under deep water. */
    lakeBed: string;
    paved: Record<Paved, string>;
    /** The models of some street objects. The others are made in code. */
    models: Partial<Record<StreetRole, ObjectLook>>;
    stone: string;
    metal: string;
    light: string;
    water: string;
    hedge: string;
    /** What grows has the colours of its photos. Each plant changes them a little, between these two. */
    plants: Record<Twig, [string, string]>;
    /** The floor under the water of the fountain. */
    pool: string;
    /** The landmark in the middle of the plaza, from its foot to its top. */
    landmark: string[];
    /** The buildings far behind the hedge. */
    skyline: [string, string, string];
  };
  signs: { panel: string; text: string; accent: string; accentText: string };
  /** The paint of each car, and what everything else on it is made of. */
  car: { paints: string[]; parts: Record<CarPart, string> };
  /** The accent of each robot comes from its building. */
  robot: { body: string; joints: string; face: string; eyes: string };
  /** The inhabitants: their body and its second colour, what all of them have at their joints, and their light. */
  crowd: { looks: [string, string][]; joints: string; light: string };
};

/** Dark blue, cognac and a warm grey. */
const LEATHER = ["#3d5583", "#a8683a", "#8f8a84"];

/** The look of Stage 1: white walls, navy lines, warm floors, and blue for the way up. */
export const baseSkin: Skin = {
  surfaces: { satin: 0.42, clear: 0.12 },
  materials: {
    facade: { colour: "#f4f6fb" },
    trim: { colour: "#1d3158" },
    glass: { colour: "#a9d3ff", opacity: 0.2 },
    inner: { colour: "#eef2f9" },
    core: { colour: "#c4d5f3" },
    floor: { colour: "#d6c6ab" },
    ceiling: { colour: "#fbfcfe" },
    roof: { colour: "#94a5be" },
    step: { colour: "#e6ecf6" },
    rail: { colour: "#7db4ff", opacity: 0.38 },
    metal: { colour: "#b6c2d4" },
    wood: { colour: "#b98d60" },
  },
  lamps: { above: [2.55, 2.5, 2.42], below: [1.55, 1.5, 1.44] },
  blinds: { panes: ["#7fa6d6", "#8db3df", "#7199cb", "#9cc0e8"], shade: "#5c7396" },
  objects: {
    couch: { model: "couch", scale: [1.25, 1.25, 1.25], covers: LEATHER },
    armchair: { model: "armchair", scale: [1.25, 1.25, 1.25], covers: LEATHER },
    table: { model: "table", scale: [1.35, 1.3, 1.35] },
    rug: { model: "rug", scale: [1, 1, 1], covers: ["#8d99b3", "#b8a88f", "#6f86ad"] },
    bench: { model: "bench", scale: [1.25, 1.25, 1.25] },
  },
  pot: { outside: "#eceff5", earth: "#4a3a2c" },
  elevator: {
    cabin: {
      inner: { colour: "#dfe8f7" },
      floor: { colour: "#4b5f85" },
      metal: { colour: "#b6c2d4" },
      trim: { colour: "#1d3158" },
    },
    lamp: "#fff6e4",
    display: "#0b1830",
    digits: "#5fe0ff",
    button: "#dbe6f8",
    called: "#23c4f0",
  },
  exhibits: {
    board: "#fbfcff",
    text: "#13233f",
    quiet: "#4a5d7e",
    line: "#c9d5ea",
    soft: "#e8eefa",
    accent: "#2864f5",
    accentText: "#ffffff",
    good: "#12805a",
    bad: "#c2362f",
    frame: "#1d3158",
    stage: "#dde6f5",
    glow: "#23c4f0",
    off: "#9fb0cb",
  },
  land: {
    grass: "#93c47d",
    sand: "#d9c9a0",
    rock: "#a49c90",
    lakeBed: "#4d6a5c",
    paved: {
      stone: "#dfe4ee",
      light: "#f1f4f9",
      dark: "#9fb0cc",
      line: "#2864f5",
      road: "#7f8da6",
      mark: "#f4f7fc",
    },
    models: {
      bench: { model: "bench", scale: [1.25, 1.25, 1.25] },
      bin: { model: "bin", scale: [1.1, 1.1, 1.1] },
      planter: { model: "planter", scale: [1, 1, 1], covers: ["#7fa865"] },
    },
    stone: "#c6d0e2",
    metal: "#33456b",
    light: "#fff3d6",
    water: "#4bb8ec",
    hedge: "#4f9a5c",
    plants: {
      oak: ["#f2ffe0", "#ffffff"],
      beech: ["#f4ffee", "#ffffff"],
      fir: ["#e6fff4", "#ffffff"],
      laurel: ["#e2f5d8", "#ffffff"],
    },
    pool: "#2f7f9e",
    landmark: ["#1d3158", "#2864f5", "#35c8f5", "#f4f9ff"],
    skyline: ["#c9d8ee", "#b7c9e4", "#d8e3f4"],
  },
  signs: { panel: "#ffffff", text: "#13233f", accent: "#2864f5", accentText: "#ffffff" },
  car: {
    // Black first: it waits on the plaza. Then red, pearl, orange, blue, violet and graphite.
    paints: ["#07080a", "#9c0a14", "#e2e6ec", "#d2510c", "#0b37a8", "#3d1a66", "#3a3f46"],
    parts: {
      paint: "#ffffff",
      trim: "#0c0d0f",
      lip: "#e8a50c",
      grille: "#15171a",
      window: "#07090c",
      metal: "#9aa2ac",
      rim: "#15161a",
      tyre: "#1b1c1f",
      caliper: "#b80f12",
      headlight: "#dfe6ee",
      taillight: "#8c0a08",
      signal: "#b4480a",
      mirror: "#5a6673",
      glass: "#0a1119",
    },
  },
  robot: { body: "#f4f7fd", joints: "#33456b", face: "#0c1830", eyes: "#8fe9ff" },
  crowd: {
    looks: [
      ["#e9e6de", "#c8743a"],
      ["#3a4454", "#93a1b1"],
      ["#2f7f86", "#edf1f3"],
      ["#cbbd9f", "#33405a"],
      ["#8c2f39", "#e2dcd2"],
      ["#5f7650", "#e9e4d6"],
      ["#dfe5ec", "#2f5fb3"],
      ["#8b93a0", "#e0a83e"],
      ["#26406e", "#d9dfe8"],
    ],
    joints: "#14181f",
    light: "#5fe3ff",
  },
};
