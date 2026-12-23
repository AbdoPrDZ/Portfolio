import { words } from "@/content/words";
import { setSound } from "@/sound/useSound";
import { useHud } from "@/store/hud";
import { useKey } from "@/ui/input/useKey";
import { DockButton, Icon } from "./DockButton";

/** Turns the sounds of the city on and off. The voices of the robots have their own switch. */
export function SoundSwitch() {
  const isOn = useHud((hud) => hud.sound);
  const turn = () => setSound(!useHud.getState().sound);
  useKey("KeyM", turn);

  return (
    <DockButton
      label={isOn ? words.sound.off : words.sound.on}
      hint="M"
      isLit={isOn}
      aria-pressed={isOn}
      onClick={turn}
    >
      <Icon>
        <path d="M3 7.5v5h3l4 3.5V4L6 7.5H3Z" fill="currentColor" />
        {isOn ? (
          <path d="M13 7.2a4 4 0 0 1 0 5.6M15.4 4.8a7.4 7.4 0 0 1 0 10.4" />
        ) : (
          <path d="m13.4 7.8 4.4 4.4M17.8 7.8l-4.4 4.4" />
        )}
      </Icon>
    </DockButton>
  );
}
