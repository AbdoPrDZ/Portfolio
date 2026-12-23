import type { Metadata } from "next";
import { buildings } from "@/city/data/buildings/index";
import { CityLoader } from "@/scene/SceneLoader";
import { Masthead } from "@/ui/hud/Masthead";

export const metadata: Metadata = { title: "The city" };

const open = buildings.filter((building) => building.open).length;

export default function CityPage() {
  return (
    <main className="relative h-dvh overflow-hidden">
      <CityLoader />
      <Masthead>
        The city is growing: {open} of {buildings.length} buildings are open. Start with the Welcome
        Pavilion in front of you.
      </Masthead>
    </main>
  );
}
