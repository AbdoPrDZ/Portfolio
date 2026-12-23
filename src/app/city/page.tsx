import type { Metadata } from "next";
import Link from "next/link";
import { buildings } from "@/city/data/buildings/index";
import { CityLoader } from "@/scene/SceneLoader";

export const metadata: Metadata = { title: "The city" };

const open = buildings.filter((building) => building.open).length;

export default function CityPage() {
  return (
    <main className="relative h-dvh overflow-hidden">
      <CityLoader />
      <header
        data-overlay
        className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-3 p-4 *:pointer-events-auto *:rounded-2xl *:bg-navy/85 *:px-5 *:py-3"
      >
        <div>
          <h1 className="text-lg font-semibold">Pr&rsquo;s Land</h1>
          <p className="text-sm text-mist">
            The city is growing: {open} of {buildings.length} buildings are open. Start with the
            Welcome Pavilion in front of you.
          </p>
        </div>
        <nav aria-label="Leave the city" className="flex gap-5 underline underline-offset-4">
          <Link href="/">Home</Link>
          <Link href="/portfolio">Normal portfolio</Link>
        </nav>
      </header>
    </main>
  );
}
