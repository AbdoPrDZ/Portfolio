import { create } from "zustand";

/**
 * What has to come before somebody sees the city, in the order in which the screen names it. The numbers are the part
 * of the whole time that each of them usually takes: they are measured, so the bar goes on evenly.
 */
export const PARTS = {
  code: 18,
  world: 8,
  visitor: 8,
  cars: 8,
  robots: 4,
  people: 4,
  programs: 12,
  pictures: 14,
  first: 24,
} as const;
export type Part = keyof typeof PARTS;
export const PART_NAMES = Object.keys(PARTS) as Part[];
const WHOLE = Object.values(PARTS).reduce((sum, part) => sum + part, 0);

type Done = Record<Part, number>;
type Loading = {
  /** How much of each part is there, from 0 to 1. */
  done: Done;
  /** The city is before the eyes of the visitor. */
  shown: boolean;
  /** It cannot start in this browser. */
  failed: boolean;
};

const fresh = (): Loading => ({
  done: Object.fromEntries(PART_NAMES.map((part) => [part, 0])) as Done,
  shown: false,
  failed: false,
});

/** How far the city is. The simulation and the 3D view tell it, and the screen before the city shows it. */
export const useLoading = create<Loading>(fresh);

/** So much of a part is there. It never goes back, whoever tells it and however often. */
export function tell(part: Part, share = 1) {
  const { done } = useLoading.getState();
  const now = Math.min(1, Math.max(done[part], share || 0));
  if (now !== done[part]) useLoading.setState({ done: { ...done, [part]: now } });
}

/** All of it together, from 0 to 1. */
export const shareOf = (done: Done) =>
  PART_NAMES.reduce((sum, part) => sum + PARTS[part] * done[part], 0) / WHOLE;
/** What it waits for now, or null when everything is there. */
export const partNow = (done: Done) => PART_NAMES.find((part) => done[part] < 1) ?? null;

export const show = () => useLoading.setState({ shown: true });
export const fail = () => useLoading.setState({ failed: true });
/** The visitor left: who comes back sees all of it again, only faster. */
export const startAgain = () => useLoading.setState(fresh());
