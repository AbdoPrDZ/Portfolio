import { vec, type Vec3 } from "../space.ts";

const RAD = Math.PI / 180;
const DAY = 86_400_000;
/** Noon in Greenwich on 1 January 2000, where the tables of astronomers begin. */
const EPOCH = Date.UTC(2000, 0, 1, 12);

/** A place on earth, in degrees: north and east are positive. */
export type Spot = { latitude: number; longitude: number };

export type Sun = {
  /** From the ground to the sun, with a length of 1, in the directions of the city. */
  direction: Vec3;
  /** Its height above the horizon in radians. Below 0 it is under it. */
  height: number;
  /** How far the stars have turned, in radians. */
  stars: number;
};

/** Where the sun stands at a moment, seen from a place on earth. Right to about a hundredth of a degree. */
export function sunAt(moment: number, { latitude, longitude }: Spot): Sun {
  const days = (moment - EPOCH) / DAY;
  const anomaly = (357.529 + 0.98560028 * days) * RAD;
  const along =
    (280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const tilt = (23.439 - 0.00000036 * days) * RAD;
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(along), Math.cos(along));
  const declination = Math.asin(Math.sin(tilt) * Math.sin(along));

  const turned = (280.46061837 + 360.98564736629 * days + longitude) * RAD;
  const hour = turned - ascension;
  const [sinLat, cosLat] = [Math.sin(latitude * RAD), Math.cos(latitude * RAD)];
  const [sinDec, cosDec] = [Math.sin(declination), Math.cos(declination)];
  const up = sinLat * sinDec + cosLat * cosDec * Math.cos(hour);
  const east = -cosDec * Math.sin(hour);
  const north = sinDec * cosLat - cosDec * sinLat * Math.cos(hour);
  return {
    direction: vec(east, up, -north),
    height: Math.asin(up),
    stars: turned % (Math.PI * 2),
  };
}

/** The opposite place in the sky: there the moon is always full. */
export const moonOf = ({ direction: { x, y, z } }: Sun): Vec3 => vec(-x, -y, -z);
