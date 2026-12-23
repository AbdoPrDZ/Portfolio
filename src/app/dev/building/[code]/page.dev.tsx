import { notFound } from "next/navigation";
import { BUILDING_IDS, type BuildingId } from "@/city/schema";
import { BuildingTry } from "../_parts/BuildingTry";

/** Any building by its code, by itself on an empty field. Exists only while developing. */
export default async function BuildingPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!BUILDING_IDS.includes(code as BuildingId)) notFound();
  return (
    <main className="relative h-dvh overflow-hidden">
      <h1 className="sr-only">Building {code}</h1>
      <BuildingTry key={code} id={code as BuildingId} />
    </main>
  );
}
