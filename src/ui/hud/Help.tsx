import { useState } from "react";
import { words } from "@/content/words";
import { useHud } from "@/store/hud";

/** How to move, for the device that the visitor uses. */
export function Help() {
  const device = useHud((hud) => hud.device);
  const isReading = useHud((hud) => hud.reading !== null);
  const isDriving = useHud((hud) => hud.drive !== null);
  const isTalking = useHud((hud) => hud.talk !== null);
  // On a small screen it would cover the place of the stick.
  const [open] = useState(() => innerWidth > 640 && innerHeight > 560);
  return (
    <details
      data-overlay
      hidden={isReading}
      open={open}
      // Where there is not enough room for both, the conversation comes first.
      className={`max-w-[calc(100vw-2rem)] rounded-2xl bg-navy/85 text-sm ${isTalking ? "max-[1400px]:hidden" : ""}`}
    >
      <summary className="cursor-pointer rounded-2xl px-4 py-3 font-medium">
        {words.help.title}
      </summary>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 px-4 pb-4">
        {(isDriving ? words.help.driving : words.help)[device].map(([keys, meaning]) => (
          <div key={keys} className="contents">
            <dt className="text-cyan">{keys}</dt>
            <dd className="text-mist">{meaning}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
