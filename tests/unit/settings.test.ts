import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fail,
  PART_NAMES,
  partNow,
  shareOf,
  show,
  startAgain,
  tell,
  useLoading,
} from "@/store/loading";
import {
  change,
  QUALITIES,
  QUALITY_NAMES,
  qualityOf,
  settingsFrom,
  useSettings,
  usual,
} from "@/store/settings";

const share = () => shareOf(useLoading.getState().done);

describe("the way into the city", () => {
  beforeEach(startAgain);

  it("goes from nothing to everything, whatever comes first", () => {
    for (const names of [PART_NAMES, PART_NAMES.toReversed()]) {
      startAgain();
      expect(share()).toBe(0);
      let last = 0;
      for (const part of names) {
        for (const much of [0.4, 0.8, 1]) {
          tell(part, much);
          expect(share()).toBeGreaterThan(last);
          last = share();
        }
      }
      expect(share()).toBeCloseTo(1);
      expect(partNow(useLoading.getState().done)).toBeNull();
    }
  });

  it("never goes back, and takes no nonsense", () => {
    tell("programs", 0.6);
    const before = share();
    for (const much of [0.2, 0, NaN, -3]) tell("programs", much);
    expect(share()).toBe(before);
    tell("programs", 20);
    expect(useLoading.getState().done.programs).toBe(1);
  });

  it("names the first thing that is missing", () => {
    expect(partNow(useLoading.getState().done)).toBe("code");
    tell("code");
    tell("visitor");
    tell("world", 0.5);
    expect(partNow(useLoading.getState().done)).toBe("world");
  });

  it("starts from the beginning for somebody who comes back", () => {
    tell("code");
    show();
    fail();
    startAgain();
    expect(useLoading.getState()).toMatchObject({ shown: false, failed: false });
    expect(share()).toBe(0);
  });
});

describe("the settings", () => {
  it("are as usual on a new device, and where nonsense is remembered", () => {
    for (const text of [
      null,
      "",
      "{",
      "7",
      "null",
      '"low"',
      "[]",
      '{"sharp":"best","mouse":"9"}',
    ]) {
      expect(settingsFrom(text)).toEqual(usual());
    }
    expect(qualityOf(usual())).toBe("auto");
  });

  it("keep what is right, and bring the rest into its limits", () => {
    const kept = settingsFrom(
      JSON.stringify({
        sharp: "low",
        shadows: "still",
        effects: false,
        rate: true,
        flipped: "yes",
        mouse: 90,
        volume: { all: 0.4, city: -2, vehicles: null },
        other: 1,
      }),
    );
    expect(kept).toEqual({
      ...usual(),
      ...QUALITIES.low,
      rate: true,
      mouse: 3,
      volume: { all: 0.4, city: 0, vehicles: 1, voices: 1 },
    });
  });

  it("have one word for each quality, and none for an own choice", () => {
    for (const name of QUALITY_NAMES) expect(qualityOf(QUALITIES[name])).toBe(name);
    expect(qualityOf({ ...QUALITIES.high, effects: false })).toBeNull();
  });

  it("are remembered, and also work where nothing can be kept", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", { setItem: (key: string, text: string) => store.set(key, text) });
    change({ mouse: 1.5 });
    change(QUALITIES.medium);
    expect(settingsFrom(store.get("prs-land.settings")!)).toEqual(useSettings.getState());
    expect(useSettings.getState()).toMatchObject({ mouse: 1.5, sharp: "medium" });

    vi.stubGlobal("localStorage", {
      setItem: () => {
        throw new Error("full");
      },
    });
    change({ mouse: 2 });
    expect(useSettings.getState().mouse).toBe(2);
    vi.unstubAllGlobals();
    useSettings.setState(usual());
  });
});
