import type { Input } from "@/sim/game";
import { clamp } from "@/sim/space";
import { useHud } from "@/store/hud";
import { useSettings } from "@/store/settings";

/** Physical keys, so they are at the same place on every keyboard. */
const KEYS = {
  forward: ["KeyW", "ArrowUp"],
  back: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  run: ["ShiftLeft", "ShiftRight"],
  jump: ["Space"],
  turnLeft: ["KeyJ"],
  turnRight: ["KeyL"],
  lookUp: ["KeyI"],
  lookDown: ["KeyK"],
  closer: ["Equal", "NumpadAdd"],
  further: ["Minus", "NumpadSubtract"],
  interact: ["KeyE"],
  horn: ["KeyH"],
  sink: ["KeyC"],
} as const;
type Key = keyof typeof KEYS;
const byCode = new Map<string, Key>(
  Object.entries(KEYS).flatMap(([key, codes]) => codes.map((code) => [code, key as Key] as const)),
);

/** Radians for each pixel, and for each second with a key. */
const LOOK = { mouse: 0.0024, drag: 0.005, touch: 0.007, keys: 2 };
/** Some browsers tell of a jump of the mouse that never happened. No hand is so fast, in pixels. */
const JUMP = 400;
/** Pixels from the middle of the stick to a full walk, and to a run. */
export const STICK = { walk: 48, run: 78 };
/** The part of a touch screen, from the left, that is the stick. The rest looks around. */
const STICK_SIDE = 0.45;

/** Somebody who types or chooses in a field does not want to walk. */
export const takesKeys = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  Boolean(target.closest("input, textarea, select, [contenteditable], dialog"));
/** On a link or a button these keys have their own meaning. */
const takesPress = (target: EventTarget | null, code: string) =>
  target instanceof HTMLElement &&
  ["Space", "Enter"].includes(code) &&
  Boolean(target.closest("a, button, summary"));

export type Controls = ReturnType<typeof createControls>;

/** Keyboard, mouse and touch behind one interface: the game never knows which one is used. */
export function createControls(view: HTMLElement) {
  const held = new Set<Key>();
  const pressed = new Set<Key>();
  const pointers = new Map<number, { x: number; y: number; stick: boolean }>();
  const look = { turn: 0, tilt: 0, zoom: 0 };
  const listeners = new AbortController();
  const { signal } = listeners;

  /** The hand moved so far, in pixels. */
  function lookBy(dx: number, dy: number, speed: number) {
    const { mouse, flipped } = useSettings.getState();
    look.turn -= dx * speed * mouse;
    look.tilt += dy * speed * mouse * (flipped ? -1 : 1);
  }

  function letGo() {
    held.clear();
    pressed.clear();
    pointers.clear();
    useHud.setState({ stick: null });
  }

  window.addEventListener(
    "keydown",
    (event) => {
      const key = byCode.get(event.code);
      if (!key || event.ctrlKey || event.metaKey || event.altKey) return;
      if (takesKeys(event.target) || takesPress(event.target, event.code)) return;
      // Otherwise the space bar and the arrows would scroll the page.
      event.preventDefault();
      if (!event.repeat) pressed.add(key);
      held.add(key);
      useHud.setState({ device: "keyboard" });
    },
    { signal },
  );
  window.addEventListener(
    "keyup",
    (event) => {
      const key = byCode.get(event.code);
      if (key) held.delete(key);
    },
    { signal },
  );
  // A key that is let go in another window never tells this one.
  window.addEventListener("blur", letGo, { signal });
  document.addEventListener("visibilitychange", letGo, { signal });

  /** The view has the mouse. Without a pointer on the screen it can turn on and on. */
  const isLooking = () => document.pointerLockElement === view;
  /** A panel took the mouse, and gives it back when it closes. */
  let lent = false;
  async function takeMouse() {
    if (isLooking() || useHud.getState().clicks) return;
    try {
      await view.requestPointerLock();
    } catch {
      // Not allowed here, or too soon after Escape. Then the view turns while a button is held.
    }
  }
  document.addEventListener(
    "pointerlockchange",
    () => {
      pointers.clear();
      useHud.setState({ looks: isLooking() });
    },
    { signal },
  );
  const stopListening = useHud.subscribe(({ clicks }, last) => {
    if (clicks > 0 && isLooking()) {
      lent = true;
      document.exitPointerLock();
    } else if (clicks === 0 && last.clicks > 0 && lent) {
      lent = false;
      void takeMouse();
    }
  });

  view.addEventListener(
    "pointerdown",
    (event) => {
      const touch = event.pointerType === "touch";
      // The mouse belongs to the view already: there is nothing to hold.
      if (isLooking()) return;
      const { left, width } = view.getBoundingClientRect();
      const stick =
        touch &&
        event.clientX - left < width * STICK_SIDE &&
        ![...pointers.values()].some((pointer) => pointer.stick);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, stick });
      view.setPointerCapture(event.pointerId);
      // Only now: while the browser is about to give the mouse to the view, nothing can be captured.
      if (event.pointerType === "mouse") void takeMouse();
      useHud.setState({
        device: touch ? "touch" : "keyboard",
        ...(stick && { stick: { x: event.clientX, y: event.clientY, dx: 0, dy: 0 } }),
      });
    },
    { signal },
  );
  view.addEventListener(
    "pointermove",
    (event) => {
      if (isLooking()) {
        const { movementX, movementY } = event;
        if (Math.abs(movementX) > JUMP || Math.abs(movementY) > JUMP) return;
        lookBy(movementX, movementY, LOOK.mouse);
        return;
      }
      const pointer = pointers.get(event.pointerId);
      if (!pointer) return;
      const [dx, dy] = [event.clientX - pointer.x, event.clientY - pointer.y];
      if (pointer.stick) {
        useHud.setState({ stick: { x: pointer.x, y: pointer.y, dx, dy } });
        return;
      }
      lookBy(dx, dy, event.pointerType === "touch" ? LOOK.touch : LOOK.drag);
      Object.assign(pointer, { x: event.clientX, y: event.clientY });
    },
    { signal },
  );
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    view.addEventListener(
      name,
      (event) => {
        if (pointers.get(event.pointerId)?.stick) useHud.setState({ stick: null });
        pointers.delete(event.pointerId);
      },
      { signal },
    );
  }
  view.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      look.zoom += Math.sign(event.deltaY);
    },
    { signal, passive: false },
  );

  const axis = (more: Key, less: Key) => Number(held.has(more)) - Number(held.has(less));

  return {
    /** What was asked for since the last picture. */
    read(seconds: number): Input & { interact: boolean } {
      const { stick } = useHud.getState();
      const push = stick ? Math.hypot(stick.dx, stick.dy) : 0;
      const size = push > 6 ? Math.min(1, push / STICK.walk) / push : 0;
      const turn = look.turn + axis("turnLeft", "turnRight") * LOOK.keys * seconds;
      const tilt = look.tilt + axis("lookDown", "lookUp") * LOOK.keys * 0.6 * seconds;
      const input = {
        intent: {
          move: {
            x: clamp(axis("right", "left") + (stick?.dx ?? 0) * size, -1, 1),
            y: clamp(axis("forward", "back") - (stick?.dy ?? 0) * size, -1, 1),
          },
          run: held.has("run") || push > STICK.run,
          faster: pressed.has("run"),
          jump: pressed.has("jump"),
          brake: held.has("jump"),
          horn: held.has("horn"),
          sink: held.has("sink"),
        },
        look: {
          turn,
          tilt,
          zoom: look.zoom + axis("further", "closer") * 5 * seconds,
          byHand: isLooking(),
        },
        interact: pressed.has("interact"),
      };
      Object.assign(look, { turn: 0, tilt: 0, zoom: 0 });
      pressed.clear();
      return input;
    },
    /** For the buttons on a touch screen. */
    press: (key: Key) => pressed.add(key),
    hold: (key: Key, yes: boolean) => (yes ? held.add(key) : held.delete(key)),
    dispose() {
      listeners.abort();
      stopListening();
      if (isLooking()) document.exitPointerLock();
      useHud.setState({ looks: false });
      letGo();
    },
  };
}
