"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { buildings } from "@/city/data/buildings/index";

const View = dynamic(() => import("./RobotView"), { ssr: false });

export const DOES = ["stand", "wave", "talk", "point", "walk", "run"] as const;
export type Does = (typeof DOES)[number];

/** All robots of the city beside each other. Each button lets them do one thing. */
export function RobotLine() {
  const [does, setDoes] = useState<Does>("stand");
  const [isClose, setClose] = useState(false);
  return (
    <>
      <View does={does} isClose={isClose} />
      <div className="absolute top-4 left-4 flex max-w-3xl flex-wrap gap-2 rounded-2xl bg-navy/90 p-3 text-sm">
        {DOES.map((what) => (
          <button
            key={what}
            type="button"
            aria-pressed={does === what}
            onClick={() => setDoes(what)}
            className="rounded-full border border-white/30 px-3 py-1 aria-pressed:bg-electric"
          >
            {what}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={isClose}
          onClick={() => setClose(!isClose)}
          className="rounded-full border border-white/30 px-3 py-1 aria-pressed:bg-electric"
        >
          close
        </button>
        <p className="w-full text-xs text-mist">
          From the front left: {buildings.map(({ robot }) => robot.name).join(", ")}
        </p>
      </div>
    </>
  );
}
