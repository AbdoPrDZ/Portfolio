import type { Voice } from "./voice.ts";

/** Voices of the computer itself come first: they are quick, and nothing is sent anywhere. */
function choose(voices: SpeechSynthesisVoice[]) {
  const score = ({ lang, localService, name, default: isDefault }: SpeechSynthesisVoice) =>
    Number(localService) * 8 +
    Number(/natural|enhanced|premium|neural/i.test(name)) * 4 +
    Number(/^en[-_](US|GB)/i.test(lang)) * 2 +
    Number(isDefault);
  return voices.filter(({ lang }) => /^en/i.test(lang)).sort((a, b) => score(b) - score(a))[0];
}

/** The voice that every browser has built in, or null where there is none. */
export function browserVoice(): Voice | null {
  if (typeof speechSynthesis === "undefined") return null;
  // The list of voices often arrives late, so it is asked for with each line.
  speechSynthesis.getVoices();
  let current = 0;
  return {
    read({ text }, { pitch, rate, volume }, { began, ended }) {
      const mine = ++current;
      speechSynthesis.cancel();
      const voice = choose(speechSynthesis.getVoices());
      if (!voice) return;
      const words = new SpeechSynthesisUtterance(text);
      Object.assign(words, { voice, lang: voice.lang, pitch, rate, volume });
      const isMine = () => mine === current;
      words.onstart = () => isMine() && began();
      words.onend = () => isMine() && ended();
      words.onerror = () => isMine() && ended();
      speechSynthesis.speak(words);
    },
    stop() {
      current++;
      speechSynthesis.cancel();
    },
  };
}
