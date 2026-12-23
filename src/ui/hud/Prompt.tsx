import { useHud } from "@/store/hud";
import type { Controls } from "@/ui/input/controls";

/** What the visitor can do where they stand: with one key, a click or a tap. */
export function Prompt({ controls }: { controls: Controls | null }) {
  const offer = useHud((hud) => hud.offer);
  const device = useHud((hud) => hud.device);
  // In a car and in the goggles of a drone the way out is in their own panel: here it would cover the picture.
  const isAway = useHud((hud) => hud.drive !== null || hud.offer?.id === "drone.land");
  const isTalking = useHud((hud) => hud.talk !== null);
  return (
    <div
      data-overlay
      role="status"
      // Just above the card of the robot, and otherwise near the feet of the visitor.
      className={`flex justify-center px-4 ${isTalking ? "pb-28 sm:pb-3" : "pb-28"}`}
    >
      {offer && !isAway && (
        <button
          type="button"
          // Walking goes on with the same keys after a click.
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => controls?.press("interact")}
          className="pointer-events-auto flex max-w-md items-center gap-3 rounded-full bg-electric px-5 py-3 font-medium text-white shadow-lg hover:bg-electric/90"
        >
          {device === "keyboard" && (
            <kbd className="rounded-md bg-white px-2 py-0.5 font-sans text-sm font-semibold text-navy">
              E
            </kbd>
          )}
          <span className="line-clamp-2 text-left">{offer.label}</span>
        </button>
      )}
    </div>
  );
}
