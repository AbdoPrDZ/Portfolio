"use client";

import { useSyncExternalStore } from "react";
import { CityPlan } from "./CityPlan";
import { Details } from "./Details";
import { readSelection } from "./selection";

function subscribe(changed: () => void) {
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
}
const readAddress = () => decodeURIComponent(window.location.hash.slice(1));

/** Everything on the map is a link, so it works by keyboard, with the back button and as a shared address. */
export function CityMap() {
  const selection = readSelection(useSyncExternalStore(subscribe, readAddress, () => ""));
  return (
    <main className="lg:grid lg:h-dvh lg:grid-cols-[minmax(0,1fr)_36rem]">
      <CityPlan {...selection} />
      <div
        // A new place starts at the top of the panel.
        key={selection.building?.id ?? selection.district?.id}
        className="border-white/10 px-6 py-8 max-lg:border-t lg:overflow-y-auto lg:border-l"
      >
        <Details {...selection} />
      </div>
    </main>
  );
}
