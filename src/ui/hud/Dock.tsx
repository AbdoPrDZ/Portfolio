import type { Game } from "@/sim/game";
import { useHud } from "@/store/hud";
import { Help } from "./Help";
import { SettingsSwitch } from "./SettingsSwitch";
import { SoundSwitch } from "./SoundSwitch";
import { TimeOfDay } from "./TimeOfDay";
import { ViewSwitch } from "./ViewSwitch";

/** The settings of the visitor, as small round buttons in one corner: everything else is left to the city. */
export function Dock({ game, hasSky }: { game: Game; hasSky: boolean }) {
  const isReading = useHud((hud) => hud.reading !== null);
  const isTalking = useHud((hud) => hud.talk !== null);
  return (
    <div
      data-overlay
      hidden={isReading}
      // Where there is not enough room for both, the conversation comes first.
      className={`pointer-events-none absolute bottom-4 left-4 z-10 *:pointer-events-auto ${isTalking ? "max-[1180px]:hidden" : ""}`}
    >
      <Help>
        {hasSky && <TimeOfDay game={game} />}
        <SoundSwitch />
        <ViewSwitch game={game} />
        <SettingsSwitch />
      </Help>
    </div>
  );
}
