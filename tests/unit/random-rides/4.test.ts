import { expect, it } from "vitest";
import { randomRides } from "../../support/rides";

// A thousand rides in four files, because files run at the same time.
it("makes 250 random rides, and nobody is stuck", { timeout: 60_000 }, async () => {
  expect(await randomRides(44, 250)).toBe(0);
});
