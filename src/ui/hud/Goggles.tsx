import { words } from "@/content/words";
import { useHud } from "@/store/hud";
import type { Controls } from "@/ui/input/controls";

const say = words.drone;
const CORNERS = [
  "top-0 left-0 rounded-tl-2xl border-t-2 border-l-2",
  "top-0 right-0 rounded-tr-2xl border-t-2 border-r-2",
  "bottom-0 left-0 rounded-bl-2xl border-b-2 border-l-2",
  "bottom-0 right-0 rounded-br-2xl border-b-2 border-r-2",
];

/**
 * What the goggles of a pilot show: how high and how fast the drone is, and the way out of them. Their edges are dark
 * while the visitor sees through its camera, and all of it is dark while they go on and come off.
 */
export function Goggles({ controls }: { controls: Controls | null }) {
  const flight = useHud((hud) => hud.flight);
  const isDark = useHud((hud) => hud.dark);
  return (
    <>
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-0 z-[5] bg-black ${isDark ? "opacity-100 transition-opacity duration-150" : "opacity-0 transition-opacity duration-300"}`}
      />
      {flight && <Display controls={controls} />}
    </>
  );
}

function Display({ controls }: { controls: Controls | null }) {
  const high = useHud((hud) => hud.flight?.high);
  const speed = useHud((hud) => hud.flight?.speed);
  const isLens = useHud((hud) => hud.lens);
  const device = useHud((hud) => hud.device);
  const value = "min-w-[2ch] text-right text-lg font-semibold tabular-nums text-white";
  return (
    <section aria-label={say.title} className="pointer-events-none absolute inset-0 z-[6]">
      {isLens && (
        <div
          aria-hidden
          className="absolute inset-0 shadow-[inset_0_0_11vmin_2vmin_rgb(4_8_16/0.72)]"
        >
          <div className="absolute inset-x-[7vw] inset-y-[8vh]">
            {CORNERS.map((corner) => (
              <span key={corner} className={`absolute size-7 border-white/55 ${corner}`} />
            ))}
          </div>
          <span className="absolute top-1/2 left-1/2 size-1.5 -translate-1/2 rounded-full bg-white/70" />
        </div>
      )}
      <div
        data-overlay
        // On a small screen the bottom belongs to the thumbs and the other buttons.
        className="absolute bottom-5 left-1/2 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-4 rounded-full bg-navy/72 py-2 pr-2 pl-5 text-sm whitespace-nowrap text-mist backdrop-blur-sm max-lg:top-20 max-lg:bottom-auto max-sm:gap-2.5 max-sm:pl-4"
      >
        <p className="flex items-baseline gap-1.5">
          <span className={value}>{high}</span> {say.high}
        </p>
        <p className="flex items-baseline gap-1.5">
          <span className={value}>{speed}</span> {say.speed}
        </p>
        <button
          type="button"
          // Flying goes on with the same keys after a click.
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => controls?.press("interact")}
          className="pointer-events-auto flex items-center gap-2 rounded-full bg-white/12 px-3.5 py-2 font-medium text-white hover:bg-white/22"
        >
          {device === "keyboard" && (
            <kbd className="rounded-md bg-white px-1.5 font-sans text-xs/5 font-semibold text-navy">
              E
            </kbd>
          )}
          {say.land}
        </button>
      </div>
    </section>
  );
}
