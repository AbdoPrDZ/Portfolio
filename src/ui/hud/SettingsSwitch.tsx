import { words } from "@/content/words";
import { useHud } from "@/store/hud";
import { useKey } from "@/ui/input/useKey";
import { DockButton, Icon } from "./DockButton";

/** Opens and closes the settings. */
export function SettingsSwitch() {
  const isOpen = useHud((hud) => hud.setting);
  const turn = () => useHud.setState(({ setting }) => ({ setting: !setting }));
  useKey("KeyO", turn);
  return (
    <DockButton
      label={words.settings.title}
      hint="O"
      isLit={isOpen}
      aria-expanded={isOpen}
      onClick={turn}
    >
      <Icon>
        <path d="M3 5.5h6.2M13.8 5.5H17M3 10h2.2M9.8 10H17M3 14.5h7.7M15.3 14.5H17" />
        <circle cx="11.5" cy="5.5" r="2.1" />
        <circle cx="7.5" cy="10" r="2.1" />
        <circle cx="13" cy="14.5" r="2.1" />
      </Icon>
    </DockButton>
  );
}
