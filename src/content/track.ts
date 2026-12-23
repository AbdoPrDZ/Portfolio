import type { Doing, Heard } from "../sim/exhibits/car.ts";
import { words } from "./words.ts";

const say = words.track;

/** A distance in words. The sensor hears nothing beyond four metres. */
export const distanceOf = (cm: number | null) =>
  cm === null ? "–" : cm >= 400 ? say.far : say.cm(cm);

/** What the car does, as one sentence. The board and the panel both say it. */
export function tellTrack({ doing, heard }: { doing: Doing; heard: Heard }): string {
  const [ahead, right, left] = [heard.ahead, heard.right, heard.left].map(distanceOf) as [
    string,
    string,
    string,
  ];
  const told = say.doing[doing];
  if (typeof told === "string") return told;
  if (doing === "drive" || doing === "stop") return say.doing[doing](ahead);
  if (doing === "look-left") return say.doing[doing](right);
  return (told as (right: string, left: string) => string)(right, left);
}
