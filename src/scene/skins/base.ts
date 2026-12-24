import type { Material, ObjectRole } from "@/city/kit/types";
import type { CarPart } from "@/scene/car/parts";
import type { Twig } from "@/scene/foliage/atlas";
import type { Paved, StreetRole } from "@/city/kit/land";
import type { Made } from "@/scene/materials/boxes";

export type MaterialLook = {
  colour: string;
  /** Below 1 it can be seen through, and it throws no shadow. */
  opacity?: number;
  /** How much of the light of lamps falls on it at night, from 0 to 1. */
  glows?: number;
} & Made;

export type ObjectLook = {
  model: string;
  scale: [number, number, number];
  /** The colours of its cover: leather, cloth or grass. Each building has one of them. */
  covers?: string[];
};

/** How everything looks. A layout names roles only, so another skin never moves a wall. */
export type Skin = {
  /** Its buildings are made of stone, wood, metal and glass, and not only of colours. */
  isFine?: boolean;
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
  /** The large panels on the walls of a project. */
  projectWall: Skin["exhibits"];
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
    plants: Record<Twig | "grass", [string, string]>;
    /** The floor under the water of the fountain. */
    pool: string;
    /** The landmark in the middle of the plaza, from its foot to its top. */
    landmark: string[];
    /** The buildings far behind the hedge. */
    skyline: [string, string, string];
  };
  signs: { panel: string; text: string; accent: string; accentText: string };
  /** The paint of each car, and what everything else on it is made of. */
  car: {
    paints: string[];
    parts: Record<CarPart, string>;
    /** The two screens before the driver. `turbo` and `extra` are the colours of the light behind the car. */
    screen: Record<
      | "ground"
      | "text"
      | "quiet"
      | "line"
      | "turbo"
      | "extra"
      | "land"
      | "road"
      | "house"
      | "water",
      string
    >;
  };
  /** The drone that a visitor flies, those of the city, what all of them are made of, and what a pilot wears. */
  drone: {
    own: string;
    city: string[];
    parts: Record<
      | "shell"
      | "dark"
      | "matte"
      | "metal"
      | "brass"
      | "lens"
      | "visor"
      | "button"
      | "card"
      | "tape"
      | "table"
      | "edge"
      | "lamp"
      | "tail",
      string
    >;
  };
  /** The metals of the robots that explain the buildings, and their lights. The accent of each one comes from its building. */
  robot: Record<"shell" | "cap" | "chrome" | "joints" | "face" | "eyes" | "lines" | "led", string>;
  /** The visitor: armour over dark mechanics, a black visor and blue light. */
  visitor: Record<"shell" | "second" | "dark" | "metal" | "face" | "light", string>;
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
    stone: { colour: "#c9d3e4" },
    slats: { colour: "#b98d60" },
    soffit: { colour: "#b98d60" },
    carpet: { colour: "#a9b6cf" },
    lamp: { colour: "#fff6e4" },
    signal: { colour: "#8fe3ff" },
  },
  lamps: { above: [2.55, 2.5, 2.42], below: [1.55, 1.5, 1.44] },
  blinds: { panes: ["#7fa6d6", "#8db3df", "#7199cb", "#9cc0e8"], shade: "#5c7396" },
  objects: {
    couch: { model: "couch", scale: [1.25, 1.25, 1.25], covers: LEATHER },
    armchair: { model: "armchair", scale: [1.25, 1.25, 1.25], covers: LEATHER },
    table: { model: "table", scale: [1.35, 1.3, 1.35] },
    rug: { model: "rug", scale: [1, 1, 1], covers: ["#8d99b3", "#b8a88f", "#6f86ad"] },
    bench: { model: "bench", scale: [1.25, 1.4, 1.25] },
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
  projectWall: {
    board: "#13233f",
    text: "#ffffff",
    quiet: "#c3d0e6",
    line: "#3a5180",
    soft: "#22365c",
    accent: "#4fcdf2",
    accentText: "#0b1a33",
    good: "#5fd0a4",
    bad: "#ff9a8f",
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
      bench: { model: "bench", scale: [1.25, 1.4, 1.25] },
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
      grass: ["#8fb56a", "#c9c98a"],
    },
    pool: "#2f7f9e",
    landmark: ["#1d3158", "#2864f5", "#35c8f5", "#f4f9ff"],
    skyline: ["#c9d8ee", "#b7c9e4", "#d8e3f4"],
  },
  signs: { panel: "#ffffff", text: "#13233f", accent: "#2864f5", accentText: "#ffffff" },
  drone: {
    own: "#83868c",
    // White, the blue of the city, and graphite.
    city: ["#e9edf3", "#2864f5", "#4a4f58"],
    parts: {
      // The paint comes from the drone itself.
      shell: "#ffffff",
      dark: "#17181b",
      matte: "#222428",
      metal: "#8f959d",
      brass: "#b98b46",
      lens: "#04080c",
      visor: "#0a0d12",
      button: "#ff6a13",
      card: "#b8895a",
      tape: "#2864f5",
      table: "#dfe3ea",
      edge: "#232b3a",
      lamp: "#e8f3ff",
      tail: "#4a0b0b",
    },
  },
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
      leather: "#74492f",
      suede: "#34353a",
      soft: "#4b4c50",
      roof: "#8d8b86",
      carpet: "#3a3a3d",
      gloss: "#101216",
      steel: "#8b929b",
      belt: "#232428",
      stitch: "#e6bd8c",
      speaker: "#2b2d31",
      glow: "#22b8ff",
      button: "#dfe9f5",
    },
    screen: {
      ground: "#05080e",
      text: "#f2f7ff",
      quiet: "#8fa3bd",
      line: "#22344d",
      turbo: "#22b8ff",
      extra: "#ff7a1a",
      land: "#0f1a29",
      road: "#5b7290",
      house: "#26384f",
      water: "#124a73",
    },
  },
  robot: {
    // Warm bronze with a cold cap, and turquoise light: chosen by the owner with a picture.
    shell: "#a88b80",
    cap: "#4fb3c4",
    chrome: "#d3d6d9",
    joints: "#3a3d42",
    face: "#05070a",
    eyes: "#35f0e2",
    lines: "#2fe6dd",
    led: "#ff8a1e",
  },
  visitor: {
    // White, black and blue: chosen by the owner with two pictures.
    shell: "#eceef0",
    second: "#b4c1ce",
    dark: "#1b1d22",
    metal: "#5a6069",
    face: "#04060a",
    light: "#46a8ff",
  },
  crowd: {
    looks: [
      ["#e8eaec", "#a9b5c1"],
      ["#3b4048", "#8d98a5"],
      ["#d8d2c5", "#8a7f6c"],
      ["#c2c9d1", "#4a5563"],
      ["#e8eaec", "#3b4048"],
      ["#586a80", "#c9d2db"],
      ["#e3ddd2", "#b9793f"],
      ["#8d99a5", "#e4e8ec"],
      ["#2b3c55", "#aebccb"],
    ],
    joints: "#191b20",
    light: "#6cc4ff",
  },
};
