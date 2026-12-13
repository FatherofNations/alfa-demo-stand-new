// Short filtered noise transients for the impact, with pitched tails for falling chips.
export function iceSound(ctx: AudioContext, final: boolean) {
  if (ctx.state === "suspended") void ctx.resume();
  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.19), ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const now = ctx.currentTime;
  for (let i = 0; i < (final ? 38 : 8); i++) {
    const delay = i === 0 ? 0 : Math.random() ** 2 * (final ? 0.8 : 0.105);
    const at = now + delay;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = i === 0 ? 220 : 1300 + Math.random() * 5800;
    band.Q.value = i === 0 ? 0.8 : 2 + Math.random() * 8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(i === 0 ? 0.78 : 0.18, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + (i === 0 ? 0.17 : 0.066));
    source.connect(band).connect(gain).connect(ctx.destination);
    source.start(at);
    if (!final || delay < 0.16) continue;
    const ring = ctx.createOscillator();
    const tail = ctx.createGain();
    ring.frequency.value = 1400 + Math.random() * 4300;
    tail.gain.setValueAtTime(0.017, at);
    tail.gain.exponentialRampToValueAtTime(0.0001, at + 0.17);
    ring.connect(tail).connect(ctx.destination);
    ring.start(at);
    ring.stop(at + 0.18);
  }
}
