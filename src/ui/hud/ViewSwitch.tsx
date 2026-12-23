import { useEffect } from "react";
import { words } from "@/content/words";
import type { Game } from "@/sim/game";
import { useHud } from "@/store/hud";
import { useKey } from "@/ui/input/useKey";
import { DockButton, Icon } from "./DockButton";

const KEY = "prs-land.view";

/** Remembers on this device through whose eyes the visitor sees the city. */
function setView(first: boolean) {
  useHud.setState({ first });
  try {
    localStorage.setItem(KEY, first ? "first" : "third");
  } catch {
    // Without storage the choice lasts as long as the page.
  }
}

/** Through the own eyes, or from behind. */
export function ViewSwitch({ game }: { game: Game }) {
  const isFlying = useHud((hud) => hud.flight !== null);
  const isFirst = useHud((hud) => (hud.flight ? hud.lens : hud.first));
  const turn = () => {
    const { flight, lens, first } = useHud.getState();
    if (flight) useHud.setState({ lens: !lens });
    else setView(!first);
  };
  useKey("KeyV", turn);

  useEffect(() => {
    try {
      if (localStorage.getItem(KEY) === "first") useHud.setState({ first: true });
    } catch {
      // Then they see themselves from behind.
    }
  }, []);
  // Two settings: whoever takes the goggles off sees the city as before.
  useEffect(() => {
    const tell = ({ first, lens }: { first: boolean; lens: boolean }) => {
      game.camera.see(first);
      game.camera.seeDrone(lens);
    };
    tell(useHud.getState());
    return useHud.subscribe(tell);
  }, [game]);

  return (
    <DockButton
      label={(isFlying ? words.drone.view : words.view)[isFirst ? "third" : "first"]}
      hint="V"
      isLit={isFirst}
      aria-pressed={isFirst}
      onClick={turn}
    >
      <Icon>
        {isFirst ? (
          <>
            <path d="M1.8 10S5 4.8 10 4.8 18.2 10 18.2 10 15 15.2 10 15.2 1.8 10 1.8 10Z" />
            <circle cx="10" cy="10" r="2.3" fill="currentColor" />
          </>
        ) : (
          <>
            <circle cx="10" cy="6" r="2.8" />
            <path d="M4.4 16.6c.5-3.4 2.7-5.2 5.6-5.2s5.1 1.8 5.6 5.2" />
          </>
        )}
      </Icon>
    </DockButton>
  );
}
