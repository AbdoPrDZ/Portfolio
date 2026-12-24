import { create } from "zustand";
import type { Trip } from "@/sim/car/cars";
import type { ElevatorState } from "@/sim/elevator/elevator";
import type { Goal } from "@/sim/nav/finder";
import type { Stage } from "@/sim/player/gear";
import type { GuideState, Mode } from "@/sim/robot/guide";

/** Where the thumb started and where it is now, in pixels of the page. */
export type Stick = { x: number; y: number; dx: number; dy: number };

/** What the panel of a cabin shows. */
export type Cabin = {
  id: string;
  floors: { level: number; title: string }[];
  level: number;
  going: number[];
  state: ElevatorState;
  /** The visitor stands so near to the door that it cannot close. */
  blocked: boolean;
};

/** The building and the floor that the visitor is in. */
export type Here = { building: string; name: string; level: number; title: string };

/** The car that the visitor sits in: where it goes by itself, if they do not drive. */
export type Drive = { trip: Pick<Trip, "stop" | "state"> | null };

/** The drone that the visitor flies: metres over the ground, and kilometres an hour. */
export type Flying = { high: number; speed: number };

/** What the card of the robot shows. */
export type Talk = {
  /** The building. */
  id: string;
  name: string;
  accent: string;
  mode: Mode;
  state: GuideState;
  /** The robot asks what the visitor wants. */
  asks: boolean;
  /** The visitor is in its building, so they can choose something. */
  isHere: boolean;
  line: { id: string; text: string } | null;
  /** Changes with every line, also when one is said again. */
  version: number;
  canHearMore: boolean;
  canRepeat: boolean;
};

type Hud = {
  /** The device that the visitor used last: the help and the buttons follow it. */
  device: "keyboard" | "touch";
  stick: Stick | null;
  /** The mouse turns the view without a button. The visitor starts that with a click, and ends it with Escape. */
  looks: boolean;
  /** How many open panels need the mouse for their buttons. */
  clicks: number;
  /** What the visitor can do where they stand. */
  offer: { id: string; label: string } | null;
  /** Where they are, while they are in a building. */
  here: Here | null;
  /** The room to which lights show the way. */
  goal: Goal | null;
  /** The list of floors is open. */
  choosing: boolean;
  /** The settings are open. */
  setting: boolean;
  /** Pictures in a second and their size, while the visitor wants to see it. */
  rate: { rate: number; size: string } | null;
  /** They have walked a little, so they know how. */
  moved: boolean;
  /** The elevator that they stand in. */
  cabin: Cabin | null;
  /** The car that they sit in. */
  drive: Drive | null;
  /** How fast it goes, in kilometres an hour. */
  speed: number;
  /** 1 with its turbo, and 2 with the extra turbo. */
  boost: Stage;
  /** The drone that they fly, once they see what it sees. */
  flight: Flying | null;
  /** For a moment nothing is seen, because the goggles of a drone go on or come off. */
  dark: boolean;
  /** The exhibit that they read. `version` changes with its state. */
  reading: { id: string; version: number } | null;
  talk: Talk | null;
  /** The visitor wants to hear the robots. Subtitles are always there. */
  voice: boolean;
  /** The visitor wants to hear the city: the car, the water, the doors. */
  sound: boolean;
  /** They see the city through their own eyes, and not from behind. */
  first: boolean;
  /** While they fly: through the camera of the drone, and not the drone from behind. */
  lens: boolean;
};

/** What the layer on top of the 3D view shows. The simulation knows nothing about it. */
export const useHud = create<Hud>(() => ({
  device: "keyboard",
  stick: null,
  looks: false,
  clicks: 0,
  offer: null,
  here: null,
  goal: null,
  choosing: false,
  setting: false,
  rate: null,
  moved: false,
  cabin: null,
  drive: null,
  speed: 0,
  boost: 0,
  flight: null,
  dark: false,
  reading: null,
  talk: null,
  voice: true,
  sound: true,
  first: false,
  lens: true,
}));
