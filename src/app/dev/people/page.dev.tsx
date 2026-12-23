import type { Metadata } from "next";
import { PeopleLine } from "./_parts/PeopleLine";

export const metadata: Metadata = { title: "The people" };

export default function PeoplePage() {
  return (
    <main className="relative h-dvh overflow-hidden">
      <h1 className="sr-only">The people</h1>
      <PeopleLine />
    </main>
  );
}
