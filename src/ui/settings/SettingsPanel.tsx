import { useEffect, type KeyboardEvent } from "react";
import { words } from "@/content/words";
import { setSound } from "@/sound/useSound";
import { useHud } from "@/store/hud";
import {
  change,
  MOUSE,
  QUALITIES,
  QUALITY_NAMES,
  qualityOf,
  SHARP,
  SHARPS,
  useSettings,
  usual,
  VOLUMES,
} from "@/store/settings";
import { useFreeMouse } from "@/ui/input/useFreeMouse";
import { useKey } from "@/ui/input/useKey";
import { setVoice } from "../dialogue/useVoice";
import { Choice, Group, Slider, Switch } from "./parts";
import { useFullScreen } from "./useFullScreen";

const say = words.settings;
const close = () => useHud.setState({ setting: false });

/** The settings, and the number of pictures for those who want to see it. */
export function SettingsPanel() {
  const isOpen = useHud((hud) => hud.setting && hud.reading === null);
  const rate = useHud((hud) => hud.rate);
  return (
    <>
      {rate && (
        <p
          data-overlay
          className="pointer-events-none absolute top-19 right-4 z-10 rounded-full bg-navy/75 px-3.5 py-1.5 text-sm tabular-nums backdrop-blur-sm"
        >
          <span className="font-semibold">{say.fps(rate.rate)}</span>{" "}
          <span className="text-mist">{rate.size}</span>
        </p>
      )}
      {isOpen && <Panel />}
    </>
  );
}

/** At the side, so that everybody sees at once what a change does to the city. */
function Panel() {
  const settings = useSettings();
  const sound = useHud((hud) => hud.sound);
  const voice = useHud((hud) => hud.voice);
  const full = useFullScreen();
  const quality = qualityOf(settings);
  useFreeMouse();
  useKey("Escape", close);
  // The keyboard goes back into the city when it closes.
  useEffect(() => () => (document.activeElement as HTMLElement | null)?.blur(), []);
  const press = (event: KeyboardEvent) => {
    if (event.key === "Escape" || event.code === "KeyO") {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  };
  const startAgain = () => {
    change(usual());
    setSound(true);
    setVoice(true);
  };

  return (
    <section
      data-overlay
      aria-labelledby="settings-title"
      onKeyDown={press}
      className="absolute bottom-18 left-4 z-30 flex max-h-[calc(100dvh-9.5rem)] w-[26rem] max-w-[calc(100vw-2rem)] flex-col rounded-2xl bg-navy/96 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-4 px-5 pt-4 pb-3">
        <h2 id="settings-title" className="text-lg font-semibold">
          {say.title}
        </h2>
        <button
          type="button"
          onClick={close}
          className="rounded-full border border-white/30 px-3.5 py-1.5 text-sm hover:border-white hover:bg-white/10"
        >
          {say.close}
        </button>
      </div>
      <div className="overflow-y-auto overscroll-contain px-5 pb-4">
        <Group title={say.graphics}>
          <div>
            <Choice
              label={say.quality}
              isFirst
              options={QUALITY_NAMES.map((name) => ({ name, label: say.qualities[name] }))}
              value={quality}
              onChange={(name) => change(QUALITIES[name])}
            />
            <p role="status" className="mt-2 text-sm text-pretty text-mist">
              {say.meaning[quality ?? "own"]}
            </p>
          </div>
          <Choice
            label={say.sharp}
            options={SHARPS.map((name) => ({
              name,
              label: name === "auto" ? say.qualities.auto : `${SHARP[name] * 100}%`,
            }))}
            value={settings.sharp}
            onChange={(sharp) => change({ sharp })}
          />
          <Switch
            label={say.shadows}
            isOn={settings.shadows === "all"}
            onChange={(isOn) => change({ shadows: isOn ? "all" : "still" })}
          />
          <Switch
            label={say.effects}
            isOn={settings.effects}
            onChange={(effects) => change({ effects })}
          />
          <Switch label={say.rate} isOn={settings.rate} onChange={(rate) => change({ rate })} />
          {full && <Switch label={say.full} isOn={full.isFull} onChange={full.turn} />}
        </Group>
        <Group title={say.sound}>
          <Switch label={say.isSound} isOn={sound} onChange={setSound} />
          <Switch label={say.isVoice} isOn={voice} onChange={setVoice} />
          {VOLUMES.map((name) => (
            <Slider
              key={name}
              label={say.volume[name]}
              value={settings.volume[name]}
              onChange={(value) => change({ volume: { ...settings.volume, [name]: value } })}
            />
          ))}
        </Group>
        <Group title={say.view}>
          <Slider
            label={say.mouse}
            value={settings.mouse}
            least={MOUSE.least}
            most={MOUSE.most}
            onChange={(mouse) => change({ mouse })}
          />
          <Switch
            label={say.flipped}
            isOn={settings.flipped}
            onChange={(flipped) => change({ flipped })}
          />
        </Group>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/12 pt-4">
          <p className="text-sm text-mist">{say.kept}</p>
          <button
            type="button"
            onClick={startAgain}
            className="rounded-full bg-white/10 px-3.5 py-1.5 text-sm hover:bg-white/20"
          >
            {say.usual}
          </button>
        </div>
      </div>
    </section>
  );
}
