"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

const View = dynamic(() => import("./PeopleView"), { ssr: false });

/** Both bodies from all sides, and in all versions. Each button shows one movement of the visitor. */
export function PeopleLine() {
  const [clips, setClips] = useState<string[]>([]);
  const [clip, setClip] = useState("idle");
  return (
    <>
      <View clip={clip} onClips={setClips} />
      <div className="absolute top-4 left-4 flex max-w-3xl flex-wrap gap-2 rounded-2xl bg-navy/90 p-3 text-sm">
        {clips.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={clip === name}
            onClick={() => setClip(name)}
            className="rounded-full border border-white/30 px-3 py-1 aria-pressed:bg-electric"
          >
            {name}
          </button>
        ))}
      </div>
    </>
  );
}
