import type { Metadata } from "next";
import { CityMap } from "./_parts/CityMap";

export const metadata: Metadata = { title: "City map" };

/** The whole city as a plan, made from the same data as everything else. Exists only while developing. */
export default function MapPage() {
  return <CityMap />;
}
