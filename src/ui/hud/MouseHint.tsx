import { words } from "@/content/words";
import { useHud } from "@/store/hud";

/** Says that one click is enough to look around, for as long as the mouse does not do that. */
export function MouseHint() {
  const isShown = useHud(
    ({ device, looks, clicks, reading }) =>
      device === "keyboard" && !looks && clicks === 0 && reading === null,
  );
  if (!isShown) return null;
  return (
    <p className="pointer-events-none absolute right-4 bottom-4 rounded-full bg-navy/85 px-4 py-2.5 text-sm text-mist pointer-coarse:hidden max-sm:hidden">
      <strong className="font-medium text-white">{words.mouse.click}</strong> {words.mouse.looks}
    </p>
  );
}
