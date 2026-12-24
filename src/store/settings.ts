import { create } from "zustand";

const KEY = "prs-land.settings";

/** How sharp the picture is, as a part of the sharpest one. Only this helps a slow graphics card much. */
export const SHARP = { high: 1, medium: 0.75, low: 0.6 } as const;
export type Sharp = "auto" | keyof typeof SHARP;
export const SHARPS = ["auto", "high", "medium", "low"] as const satisfies readonly Sharp[];

/** Who can be heard. `all` is everybody together. */
export const VOLUMES = ["all", "city", "vehicles", "voices"] as const;
export type Volume = Record<(typeof VOLUMES)[number], number>;

/** How fast the view turns, against what is usual. */
export const MOUSE = { least: 0.3, most: 3 };

export type Settings = {
  sharp: Sharp;
  /** The shadows of everything, or only of what stands still. */
  shadows: "all" | "still";
  /** Streaks of light, and the bursts of the highest speed. */
  effects: boolean;
  /** Shows how many pictures there are in a second. */
  rate: boolean;
  /** Each from 0 to 1. */
  volume: Volume;
  mouse: number;
  /** The mouse up turns the view down. */
  flipped: boolean;
};
type Look = Pick<Settings, "sharp" | "shadows" | "effects">;

/** One word for several settings of the picture. */
export const QUALITIES = {
  auto: { sharp: "auto", shadows: "all", effects: true },
  high: { sharp: "high", shadows: "all", effects: true },
  medium: { sharp: "medium", shadows: "all", effects: true },
  low: { sharp: "low", shadows: "still", effects: false },
} as const satisfies Record<string, Look>;
export type Quality = keyof typeof QUALITIES;
export const QUALITY_NAMES = Object.keys(QUALITIES) as Quality[];

/** The word for these settings, or null when the visitor has chosen each one by hand. */
export const qualityOf = (now: Look): Quality | null =>
  QUALITY_NAMES.find((name) => {
    const { sharp, shadows, effects } = QUALITIES[name];
    return now.sharp === sharp && now.shadows === shadows && now.effects === effects;
  }) ?? null;

export const usual = (): Settings => ({
  ...QUALITIES.auto,
  rate: false,
  volume: { all: 1, city: 1, vehicles: 1, voices: 1 },
  mouse: 1,
  flipped: false,
});

/** Reads what this device remembers. Whatever is not as it should be is as usual. */
export function settingsFrom(text: string | null): Settings {
  const settings = usual();
  let kept: Record<string, unknown>;
  try {
    kept = Object(JSON.parse(text ?? "{}")) as Record<string, unknown>;
  } catch {
    return settings;
  }
  const numberOf = (value: unknown, least: number, most: number, other: number) =>
    typeof value === "number" && Number.isFinite(value)
      ? Math.min(most, Math.max(least, value))
      : other;
  const flag = (name: "effects" | "rate" | "flipped") =>
    typeof kept[name] === "boolean" ? kept[name] : settings[name];
  const volume = Object(kept.volume) as Record<string, unknown>;
  return {
    sharp: SHARPS.find((one) => one === kept.sharp) ?? settings.sharp,
    shadows: kept.shadows === "still" ? "still" : "all",
    effects: flag("effects"),
    rate: flag("rate"),
    volume: Object.fromEntries(
      VOLUMES.map((name) => [name, numberOf(volume[name], 0, 1, 1)]),
    ) as Volume,
    mouse: numberOf(kept.mouse, MOUSE.least, MOUSE.most, settings.mouse),
    flipped: flag("flipped"),
  };
}

function remembered() {
  if (typeof window === "undefined") return usual();
  try {
    return settingsFrom(localStorage.getItem(KEY));
  } catch {
    return usual();
  }
}

/** What the visitor has set. It stays on their device and is sent nowhere. */
export const useSettings = create<Settings>(remembered);

export function change(part: Partial<Settings>) {
  useSettings.setState(part);
  try {
    localStorage.setItem(KEY, JSON.stringify(useSettings.getState()));
  } catch {
    // Without storage the choice lasts as long as the page.
  }
}
