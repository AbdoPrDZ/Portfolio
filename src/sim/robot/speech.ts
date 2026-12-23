import type { Lines } from "../../content/schema.ts";
import { STEP } from "../loop.ts";

/** What the robots remember about this visitor. It lives as long as the page. */
export type Memory = {
  /** Ids of every line that was said. */
  told: Set<string>;
  /** Buildings in which the visitor has been greeted. */
  visited: Set<string>;
};
export const createMemory = (): Memory => ({ told: new Set(), visited: new Set() });

export type Line = { id: string; text: string };

/** How fast people read, in words a second, and the time to begin. */
const READING = { pace: 3, start: 1.2 };
export const readingTime = (text: string) =>
  READING.start + text.split(/\s+/).length / READING.pace;
/** A voice may be slower than somebody who reads, but it never holds a robot for longer than this. */
const longest = (reading: number) => reading * 2 + 4;
/** A line that is not written yet takes a moment too, so everything around it can be tried. */
const SILENCE = 0.6;

export type Speech = ReturnType<typeof createSpeech>;

/** Says written lines one after another. It knows nothing about sound: a voice can hold a line. */
export function createSpeech(lines: Lines, memory: Memory) {
  let current: Line | null = null;
  /** What it says after this line. */
  let queue: string[] = [];
  let time = 0;
  let voice = false;
  let version = 0;
  /** Seconds since the last word. */
  let quiet = Infinity;
  const log: Line[] = [];
  let last: string | null = null;

  function start(id: string) {
    const text = lines[id] ?? "";
    current = { id, text };
    time = 0;
    voice = false;
    version++;
    memory.told.add(id);
    if (!text) return;
    last = id;
    log.push(current);
  }
  function end() {
    current = null;
    quiet = 0;
    version++;
    const next = queue.shift();
    if (next) start(next);
  }

  return {
    /** Lines that exist but may not be written yet. */
    has: (id: string) => id in lines,
    isWritten: (id: string) => Boolean(lines[id]),
    isTold: (id: string) => memory.told.has(id),

    /**
     * Says a line. Without being asked it says nothing twice. `after` waits for the current line to end;
     * otherwise the new one takes its place.
     */
    say(id: string, { asked = false, after = false } = {}): boolean {
      if (!(id in lines) || (!asked && memory.told.has(id))) return false;
      if (after && current) {
        if (!queue.includes(id)) queue.push(id);
        return true;
      }
      queue = [];
      start(id);
      return true;
    },
    /** Says the last line again. */
    repeat() {
      if (last) this.say(last, { asked: true });
    },
    /** On to the next line. */
    skip() {
      if (current) end();
    },
    /** Nobody listens any more. */
    hush() {
      queue = [];
      if (current) end();
    },

    step() {
      quiet += STEP;
      if (!current) return;
      time += STEP;
      const needed = current.text ? readingTime(current.text) : SILENCE;
      if (time >= (voice ? longest(needed) : needed)) end();
    },

    /** A voice began to read this line, so the line waits for it. */
    hold(id: string) {
      if (current?.id === id) voice = true;
    },
    /** The voice came to the end. */
    release(id: string) {
      if (current?.id !== id || !voice) return;
      voice = false;
      // Short lines stay for as long as somebody needs to read them.
      time = Math.max(time, readingTime(current.text) - 0.4);
    },

    get current() {
      return current;
    },
    /** It says this now, or soon. */
    isPlanned: (id: string) => current?.id === id || queue.includes(id),
    get busy() {
      return current !== null;
    },
    get quiet() {
      return current ? 0 : quiet;
    },
    /** Everything that was said, oldest first. */
    log: log as readonly Line[],
    get canRepeat() {
      return last !== null;
    },
    /** Changes with every line. */
    get version() {
      return version;
    },
  };
}
