// Where things are in the car, in the sizes of its file. The script that builds the inside of the car and the city, which
// turns the wheel and shows the screens, have to agree about them. x is to the left of the car, y up and z to its front.

type V3 = readonly [number, number, number];

/** What the driver holds: its middle, how much it leans, how large it is, and its turns for one of the front wheels. */
export const STEERING = { at: [0.4, 0.85, 0.36] as V3, leans: 0.42, radius: 0.178, turns: 5 };

type Screen = {
  at: V3;
  /** Wide and high, in metres. */
  size: readonly [number, number];
  /** How much its upper edge leans away from the driver, and how much it looks to their side, in radians. */
  leans: number;
  turns: number;
};
export const DASH = {
  /** The middle of a front seat, to each side. */
  seats: 0.4,
  /** The instruments, behind the wheel. */
  cluster: { at: [0.4, 0.925, 0.468], size: [0.32, 0.105], leans: 0.32, turns: 0 } as Screen,
  /** The map, over the block between the seats. */
  middle: { at: [0.02, 0.913, 0.452], size: [0.25, 0.15], leans: 0.2, turns: -0.16 } as Screen,
};
