import { words } from "@/content/words";
import { useHud } from "@/store/hud";

/** Says that one click is enough to look around, for as long as the mouse does not do that. */
export function MouseHint() {
  const isShown = useHud(
    ({ device, looks, clicks, reading }) =>
      device === "keyboard" && !looks && clicks === 0 && reading === null,
  );
  // The card of the robot needs the same place on a small screen.
  const isTalking = useHud((hud) => hud.talk !== null);
  if (!isShown) return null;
  return (
    <p
      className={`pointer-events-none absolute right-4 bottom-4 rounded-full bg-navy/75 px-4 py-2.5 text-sm text-mist backdrop-blur-sm pointer-coarse:hidden max-sm:hidden ${isTalking ? "max-[1400px]:bottom-24" : ""}`}
    >
      <strong className="font-medium text-white">{words.mouse.click}</strong> {words.mouse.looks}
    </p>
  );
}
