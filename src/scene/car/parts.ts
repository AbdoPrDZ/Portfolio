/**
 * What the parts of the car are made of. The model stores only the number of each one, as a place in a picture that
 * does not exist: its colours belong to the skin. The other place of that picture says how much light of the sky gets
 * into this corner of the car.
 */
export const CAR_PARTS = [
  "paint",
  "trim",
  "lip",
  "grille",
  "window",
  "metal",
  "rim",
  "tyre",
  "caliper",
  "headlight",
  "taillight",
  "signal",
  "mirror",
  "glass",
  // From here on it is the inside.
  "leather",
  "suede",
  "soft",
  "roof",
  "carpet",
  "gloss",
  "steel",
  "belt",
  "stitch",
  "speaker",
  "glow",
  "button",
] as const;
export type CarPart = (typeof CAR_PARTS)[number];
/** The parts that only somebody inside sees, or through an open door. */
export const isInner = (part: CarPart) => CAR_PARTS.indexOf(part) >= CAR_PARTS.indexOf("leather");

const COUNT = 32;
export const partPlace = (part: CarPart) => (CAR_PARTS.indexOf(part) + 0.5) / COUNT;
export const partAt = (place: number) => CAR_PARTS[Math.floor(place * COUNT)]!;
