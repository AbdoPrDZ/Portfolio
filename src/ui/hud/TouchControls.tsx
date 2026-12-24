import { words } from "@/content/words";
import { useHud } from "@/store/hud";
import { STICK, type Controls } from "@/ui/input/controls";

/** The stick under the thumb, and the buttons on a touch screen. */
export function TouchControls({ controls }: { controls: Controls | null }) {
  const device = useHud((hud) => hud.device);
  const stick = useHud((hud) => hud.stick);
  const isDriving = useHud((hud) => hud.drive !== null);
  const isFlying = useHud((hud) => hud.flight !== null);
  const isInside = useHud((hud) => hud.here !== null);
  if (device !== "touch") return null;

  const push = stick ? Math.hypot(stick.dx, stick.dy) : 0;
  const short = push > STICK.run ? STICK.run / push : 1;
  return (
    <>
      {stick && (
        <div
          aria-hidden
          className="pointer-events-none fixed size-32 -translate-1/2 rounded-full border-2 border-white/40 bg-navy/20"
          style={{ left: stick.x, top: stick.y }}
        >
          <div
            className={`absolute top-1/2 left-1/2 size-14 -translate-1/2 rounded-full ${push > STICK.run ? "bg-cyan" : "bg-white/80"}`}
            style={{ marginLeft: stick.dx * short, marginTop: stick.dy * short }}
          />
        </div>
      )}
      <button
        type="button"
        data-overlay
        className={`absolute right-6 size-20 touch-none rounded-full border-2 border-white/40 bg-navy/60 font-medium select-none active:bg-electric ${isFlying ? "bottom-30" : "bottom-8"}`}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          controls?.press("jump");
          controls?.hold("jump", true);
        }}
        onLostPointerCapture={() => controls?.hold("jump", false)}
      >
        {isDriving ? words.help.driving.brake : isFlying ? words.drone.up : words.help.jump}
      </button>
      {(isDriving || isFlying || !isInside) && (
        <button
          type="button"
          data-overlay
          className={`absolute ${isFlying ? "right-30 bottom-6" : "right-6 bottom-32"} size-20 touch-none rounded-full border-2 border-white/40 bg-navy/60 font-medium select-none active:bg-electric`}
          onPointerDown={() => controls?.press("run")}
        >
          {words.help.fast}
        </button>
      )}
      {isFlying && (
        <button
          type="button"
          data-overlay
          className="absolute right-6 bottom-6 size-20 touch-none rounded-full border-2 border-white/40 bg-navy/60 font-medium select-none active:bg-electric"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            controls?.hold("sink", true);
          }}
          onLostPointerCapture={() => controls?.hold("sink", false)}
        >
          {words.drone.down}
        </button>
      )}
    </>
  );
}
