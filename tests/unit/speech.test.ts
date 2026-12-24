import { browserVoice } from "@/lib/speech/browser-voice";
import { STEP } from "@/sim/loop";
import { createMemory, createSpeech, readingTime } from "@/sim/robot/speech";
import { afterEach, describe, expect, it, vi } from "vitest";

const lines = { one: "This is the first line.", two: "And the second one.", open: null };
const start = () => {
  const speech = createSpeech(lines, createMemory());
  const wait = (seconds: number) => {
    for (let time = 0; time < seconds; time += STEP) speech.step();
  };
  return { speech, wait };
};
const reading = readingTime(lines.one);

describe("what a robot says", () => {
  it("stays as long as somebody needs to read it", () => {
    const { speech, wait } = start();
    expect(speech.say("one")).toBe(true);
    wait(reading - 0.1);
    expect(speech.current?.text).toBe(lines.one);
    wait(0.2);
    expect(speech.current).toBeNull();
  });

  it("is not said twice, except when somebody asks", () => {
    const { speech } = start();
    speech.say("one");
    expect(speech.say("one")).toBe(false);
    expect(speech.say("one", { asked: true })).toBe(true);
    expect(speech.say("unknown")).toBe(false);
  });

  it("waits for the line before it, or takes its place", () => {
    const { speech, wait } = start();
    speech.say("one");
    speech.say("two", { after: true });
    expect(speech.current?.id).toBe("one");
    wait(reading + 0.1);
    expect(speech.current?.id).toBe("two");
    speech.say("one", { asked: true });
    expect(speech.current?.id).toBe("one");
    speech.skip();
    expect(speech.busy).toBe(false);
  });

  it("passes quickly when it is not written yet, and is not in the log", () => {
    const { speech, wait } = start();
    expect(speech.say("open")).toBe(true);
    wait(1);
    expect(speech.busy).toBe(false);
    expect(speech.log).toEqual([]);
    expect(speech.canRepeat).toBe(false);
  });

  it("waits for a voice that is slower than reading, but never for ever", () => {
    const { speech, wait } = start();
    speech.say("one");
    speech.hold("one");
    wait(reading + 2);
    expect(speech.busy).toBe(true);
    speech.release("one");
    wait(0.5);
    expect(speech.busy).toBe(false);

    speech.say("two");
    speech.hold("two");
    wait(readingTime(lines.two) * 2 + 5);
    expect(speech.busy, "the voice never came to an end").toBe(false);
  });

  it("does not listen to a voice that reads another line", () => {
    const { speech, wait } = start();
    speech.say("two");
    speech.hold("one");
    speech.release("one");
    wait(readingTime(lines.two) + 0.1);
    expect(speech.busy).toBe(false);
  });
});

describe("the voice of the browser", () => {
  afterEach(() => vi.unstubAllGlobals());
  type Spoken = { text: string; voice: { name: string }; onstart(): void; onend(): void };
  function pretend(voices: object[]) {
    const spoken: Spoken[] = [];
    const cancel = vi.fn();
    vi.stubGlobal(
      "SpeechSynthesisUtterance",
      class {
        constructor(public text: string) {}
      },
    );
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => voices,
      speak: (words: Spoken) => spoken.push(words),
      cancel,
    });
    return { spoken, cancel, voice: browserVoice()! };
  }
  const style = { pitch: 1, rate: 1, volume: 0.5 };

  it("is not there in a browser without one", () => {
    expect(browserVoice()).toBeNull();
  });

  it("is an English voice of the computer itself, if there is one", () => {
    const { spoken, voice } = pretend([
      { name: "Hortense", lang: "fr-FR", localService: true, default: true },
      { name: "Far away", lang: "en-US", localService: false, default: false },
      { name: "Here", lang: "en-US", localService: true, default: false },
    ]);
    voice.read({ id: "one", text: "Hello." }, style, { began: vi.fn(), ended: vi.fn() });
    expect(spoken[0]!.voice.name).toBe("Here");
  });

  it("says nothing, and tells nothing, when no voice speaks English", () => {
    const { spoken, voice } = pretend([{ name: "Hortense", lang: "fr-FR", localService: true }]);
    voice.read({ id: "one", text: "Hello." }, style, { began: vi.fn(), ended: vi.fn() });
    expect(spoken).toEqual([]);
  });

  it("forgets the old line when a new one begins or the visitor skips it", () => {
    const { spoken, cancel, voice } = pretend([
      { name: "Here", lang: "en-GB", localService: true },
    ]);
    const [first, second] = [
      { began: vi.fn(), ended: vi.fn() },
      { began: vi.fn(), ended: vi.fn() },
    ];
    voice.read({ id: "one", text: "One." }, style, first);
    spoken[0]!.onstart();
    voice.read({ id: "two", text: "Two." }, style, second);
    spoken[0]!.onend();
    expect(first.began).toHaveBeenCalledOnce();
    expect(first.ended).not.toHaveBeenCalled();
    voice.stop();
    spoken[1]!.onend();
    expect(second.ended).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalledTimes(3);
  });
});
