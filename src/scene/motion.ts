/** The visitor asked their device for less movement. Things then appear at once instead of flying in. */
export const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
