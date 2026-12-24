"use client";

import { useEffect } from "react";
import { fail } from "@/store/loading";
import { LoadingScreen } from "@/ui/loading/LoadingScreen";

/** For a browser that cannot draw the city, and for whatever else stops it: the way to the same projects stays open. */
export default function CityError() {
  useEffect(fail, []);
  return (
    <main className="relative h-dvh overflow-hidden">
      <h1 className="sr-only">Pr&rsquo;s Land</h1>
      <LoadingScreen />
    </main>
  );
}
