import type { Going } from './body';
import { degreeHz, type Song } from './theory';
import { createChannel, follow, type Rig } from './voices';

/** The note the recorded bell was cast on, Hz. It carries a major third. */
const CAST = 161.6;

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
  const air = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 520, Q: 0.4 });
  const veil = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 900, Q: 0.3 });
  spray.connect(veil).connect(destination);
  wind.connect(air).connect(destination);
  const wet = createChannel(rig, destination, 0.48);
  let bell: AudioBuffer | undefined, last = -1;
  let runs: AudioParam | undefined, blows: AudioParam | undefined;
  const ready = Promise.all(['wash', 'wind', 'bell'].map(name => recording(ctx, name + '.mp3').catch(error => console.warn(error))))
    .then(([water, rush, chime]) => {
      const start = ctx.currentTime + 0.05;
      if (water) runs = loop(ctx, spray, water, start, 0.25, 13).playbackRate;
      if (rush) blows = loop(ctx, wind, rush, start, 0.25, 11).playbackRate;
      if (chime) bell = chime;
    });

  return {
    ready,
    move({ speed, on, rush }: Going, height: number, cover = 0) {
      const now = ctx.currentTime;
      const fast = Math.min(speed / 80, 1);
      const high = Math.min(1, Math.max(0, height / 240));
      // The rush climbs in pitch by octaves, as an ear hears speed, and the air opens with it.
      follow(air.frequency, 520 * 2 ** ((1.7 * rush + 0.5 * high) * (1 - cover)), now, 0.38);
      if (blows) follow(blows, 0.84 + 0.36 * rush + 0.05 * high, now, 0.45);
      follow(wind.gain, rush ** 1.2 * (1 - 0.9 * cover) * (on === 'air' ? 0.35 + 0.08 * high : 0.09), now, 0.34);
      const skims = on === 'water';
      follow(veil.frequency, 900 * 2 ** (1.6 * fast), now, 0.25);
      if (runs) follow(runs, 0.86 + 0.24 * fast, now, 0.4);
      follow(spray.gain, skims ? 0.16 + 0.62 * Math.sqrt(fast) : 0, now, skims ? 0.16 : 0.55);
    },
    /** The bell, set on the song's own major chord: its tonic's, or in a minor song its relative's. */
    strike(level: number, song: Song) {
      const now = ctx.currentTime;
      if (!bell || now - last < 0.35) return;
      last = now;
      const hit = new AudioBufferSourceNode(ctx, { buffer: bell, playbackRate: degreeHz(song, song.mode[2] === 4 ? 7 : 9) / CAST });
      hit.connect(new GainNode(ctx, { gain: level })).connect(wet);
      hit.start(now);
    },
  };
}
