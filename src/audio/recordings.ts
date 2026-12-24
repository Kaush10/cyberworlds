import { createChannel, follow, type Rig } from './voices';

export async function recording(ctx: BaseAudioContext, file: string) {
  const response = await fetch(import.meta.env.BASE_URL + 'music/' + file);
  if (!response.ok) throw new Error(`Could not load ${file} (${response.status})`);
  return ctx.decodeAudioData(await response.arrayBuffer());
}

/** Both ends include a copy of the opposite end. Skip that padding on
 * the first pass as well as every repeat, even after resampling. */
export function loop(ctx: BaseAudioContext, to: AudioNode, buffer: AudioBuffer, start: number, pad: number, duration: number) {
  const source = new AudioBufferSourceNode(ctx, { buffer, loop: true, loopStart: pad, loopEnd: pad + duration });
  source.connect(to);
  source.start(start, pad);
  return source;
}

/** One stereo pair of loops for the whole journey. The high wind opens as
 * the wings climb. Near the water, spray runs on briefly after takeoff. */
export function currents(rig: Rig, destination: AudioNode) {
  const { ctx } = rig;
  const spray = new GainNode(ctx, { gain: 0 });
  const wind = new GainNode(ctx, { gain: 0 });
  const air = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 820, Q: 0.4 });
  spray.connect(destination);
  wind.connect(air).connect(destination);
  const wet = createChannel(rig, destination, 0.48);
  let bell: AudioBuffer | undefined, last = -1;
  const ready = Promise.all(['wash', 'wind', 'bell'].map(name => recording(ctx, name + '.mp3').catch(error => console.warn(error))))
    .then(([water, rush, chime]) => {
      const start = ctx.currentTime + 0.05;
      if (water) loop(ctx, spray, water, start, 0.25, 13);
      if (rush) loop(ctx, wind, rush, start, 0.25, 11);
      if (chime) bell = chime;
    });

  return {
    ready,
    move(speed: number, height: number, skimming: boolean, airborne: boolean, cover = 0) {
      const now = ctx.currentTime;
      const fast = Math.min(speed / 80, 1);
      const high = Math.min(1, Math.max(0, height / 240));
      follow(air.frequency, 700 + (fast * 1120 + high * 900) * (1 - cover), now, 0.38);
      follow(wind.gain, fast * (1 - 0.9 * cover) * (airborne ? 0.48 + 0.14 * high : 0.12), now, 0.34);
      follow(spray.gain, skimming ? 0.17 + 0.62 * Math.sqrt(fast) : 0, now, skimming ? 0.16 : 0.55);
    },
    strike(level: number) {
      const now = ctx.currentTime;
      if (!bell || now - last < 0.35) return;
      last = now;
      const hit = new AudioBufferSourceNode(ctx, { buffer: bell });
      hit.connect(new GainNode(ctx, { gain: level })).connect(wet);
      hit.start(now);
    },
  };
}
