import { useEffect, useRef } from "react";
import { takesKeys } from "@/ui/input/controls";

/**
 * One key for one thing on the screen, for as long as nobody types. `key` is its place on the keyboard ("KeyM"), or the
 * sign on it ("?"), which has another place on every keyboard.
 */
export function useKey(key: string, act: () => void, isOn = true) {
  const latest = useRef(act);
  useEffect(() => {
    latest.current = act;
  });
  useEffect(() => {
    if (!isOn) return;
    const press = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if ((event.code !== key && event.key !== key) || takesKeys(event.target)) return;
      event.preventDefault();
      latest.current();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [key, isOn]);
}
