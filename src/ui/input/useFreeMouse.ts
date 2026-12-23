import { useEffect } from "react";
import { useHud } from "@/store/hud";

/** While something with buttons and no keys is open, the mouse belongs to it, and not to the view. */
export function useFreeMouse(isNeeded = true) {
  useEffect(() => {
    if (!isNeeded) return;
    const change = (by: number) => useHud.setState(({ clicks }) => ({ clicks: clicks + by }));
    change(1);
    return () => change(-1);
  }, [isNeeded]);
}
