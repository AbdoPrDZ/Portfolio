import { useEffect } from "react";
import { words } from "@/content/words";
import { setSound } from "@/sound/useSound";
import { useHud } from "@/store/hud";
import { takesKeys } from "@/ui/input/controls";

/** Turns the sounds of the city on and off. The voices of the robots have their own switch. */
export function SoundSwitch() {
  const isOn = useHud((hud) => hud.sound);
  const isTalking = useHud((hud) => hud.talk !== null);
  const isReading = useHud((hud) => hud.reading !== null);

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code !== "KeyM" || takesKeys(event.target)) return;
      setSound(!useHud.getState().sound);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);

  const label = isOn ? words.sound.off : words.sound.on;
  return (
    <button
      type="button"
      data-overlay
      hidden={isReading}
      aria-pressed={isOn}
      aria-label={label}
      title={label}
      // Walking goes on with the same keys after a click.
      onPointerDown={(event) => event.preventDefault()}
      onClick={() => setSound(!isOn)}
      className={`rounded-2xl bg-navy/85 p-3 hover:bg-navy ${isTalking ? "max-[1400px]:hidden" : ""}`}
    >
      <svg
        viewBox="0 0 20 20"
        aria-hidden
        className={`size-5 ${isOn ? "text-cyan" : "text-mist"}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      >
        <path d="M3 7.5v5h3l4 3.5V4L6 7.5H3Z" fill="currentColor" strokeLinejoin="round" />
        {isOn ? (
          <path d="M13 7.2a4 4 0 0 1 0 5.6M15.4 4.8a7.4 7.4 0 0 1 0 10.4" />
        ) : (
          <path d="m13.4 7.8 4.4 4.4M17.8 7.8l-4.4 4.4" />
        )}
      </svg>
    </button>
  );
}
