/** Everything goes through here to the loudspeaker: never too loud, however much happens at once. */
export function createMixer(ctx: BaseAudioContext) {
  const master = ctx.createGain();
  master.gain.value = 1;
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -9;
  limit.knee.value = 6;
  limit.ratio.value = 12;
  limit.attack.value = 0.004;
  limit.release.value = 0.16;
  master.connect(limit).connect(ctx.destination);
  const bus = () => {
    const gain = ctx.createGain();
    gain.connect(master);
    return gain;
  };
  return { master, car: bus(), city: bus(), drones: bus() };
}
