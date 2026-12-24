"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useHud } from "@/store/hud";

/** The name of the city, and the ways out of it. What it says to somebody who arrives goes once they walk. */
export function Masthead({ children }: { children: ReactNode }) {
  const hasMoved = useHud((hud) => hud.moved || hud.setting);
  const isReading = useHud((hud) => hud.reading !== null);
  const link = "rounded-full px-3.5 py-2 hover:bg-white/15";
  return (
    <header
      data-overlay
      hidden={isReading}
      className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-4 *:pointer-events-auto"
    >
      <div className="max-w-xs">
        <h1 className="w-fit rounded-full bg-navy/75 px-4 py-2.5 text-sm leading-6 font-semibold backdrop-blur-sm">
          Pr&rsquo;s Land
        </h1>
        <p
          hidden={hasMoved}
          className="mt-2 rounded-2xl bg-navy/75 px-4 py-3 text-sm text-pretty text-mist backdrop-blur-sm max-sm:hidden"
        >
          {children}
        </p>
      </div>
      <nav
        aria-label="Leave the city"
        className="flex rounded-full bg-navy/75 p-0.5 text-sm backdrop-blur-sm"
      >
        <Link href="/" className={link}>
          Home
        </Link>
        <Link href="/portfolio" className={link}>
          Normal portfolio
        </Link>
      </nav>
    </header>
  );
}
