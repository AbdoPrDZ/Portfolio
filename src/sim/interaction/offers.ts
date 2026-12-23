import { headingTo, turnBetween, type Vec3 } from "../space.ts";

/** Something that the visitor can do here, with one key or one press. */
export type Offer = {
  id: string;
  label: string;
  at: Vec3;
  /** From how far, in metres. */
  reach: number;
  act(): void;
};

/** What the visitor most likely means: near, and rather in front of them than behind. */
export function bestOffer(offers: Offer[], visitor: { at: Vec3; heading: number }): Offer | null {
  let best: Offer | null = null;
  let score = Infinity;
  for (const offer of offers) {
    if (Math.abs(offer.at.y - visitor.at.y) > 2) continue;
    const distance = Math.hypot(offer.at.x - visitor.at.x, offer.at.z - visitor.at.z);
    if (distance > offer.reach) continue;
    const aside = Math.abs(turnBetween(visitor.heading, headingTo(visitor.at, offer.at)));
    if (aside > 2 && distance > 1) continue;
    const here = distance + aside * 0.8;
    if (here < score) {
      best = offer;
      score = here;
    }
  }
  return best;
}
