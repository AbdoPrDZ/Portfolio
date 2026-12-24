/** How a robot sounds. 1 is normal. */
export type VoiceStyle = { pitch: number; rate: number };

/** Something that can read a line aloud. Recorded voices can take its place later. */
export type Voice = {
  /**
   * Reads a line, and stops whatever it read before. `began` is called with the first sound and `ended`
   * after the last one, or not at all: nobody may wait for them.
   */
  read(
    line: { id: string; text: string },
    /** `volume` goes from 0 to 1. */
    style: VoiceStyle & { volume: number },
    on: { began(): void; ended(): void },
  ): void;
  stop(): void;
};
