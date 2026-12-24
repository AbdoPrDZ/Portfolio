import { useSettings } from "@/store/settings";

/** The visitor asked their device for less movement. Things then appear at once instead of flying in. */
export const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The visitor wants to see streaks of light and bursts. */
export const hasEffects = () => useSettings.getState().effects;
