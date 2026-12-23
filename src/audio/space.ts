import type { Listener, Point } from './contract';
import { transient, type Rig } from './voices';

/**
 * Where a sound is, as an ear hears it: quieter, duller, later and more of the hall the further away it is,
 * panned by its bearing from the way the listener faces, and as wide as the thing is from here.
 */
export interface Hearing {
  distance: number;
  /** -1 hard left, 1 hard right. */
  pan: number;
  /** Direct level, 1 within the source's own size. */
  gain: number;
  /** Low-pass for the air between, and the head's shadow on sounds from behind. */
  cutoff: number;
  /** Seconds the sound takes to arrive. */
  delay: number;
  /** Send into the hall, which falls far less with distance than the direct sound does, so far off the hall is most of it. */
  wet: number;
  /** 0..1 share of the stereo field the source spans. */
  width: number;
}

const SPEED_OF_SOUND = 343;
/** Physical delay, kept short enough that what is seen and what is heard still read as one event. */
export const MAX_DELAY = 1.2;
const ROLLOFF = 0.85;
/** Metres over which the air takes the top octaves away. */
const AIR = 300;

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/** `size` is the source's own scale in metres: inside it the sound is all around, beyond it it falls away. */
export function hear(listener: Listener, at: Point, size: number): Hearing {
  const dx = at.x - listener.x;
  const dy = at.y - listener.y;
  const dz = at.z - listener.z;
  const distance = Math.hypot(dx, dy, dz);
  const flat = Math.hypot(dx, dz);
  const bearing = Math.atan2(dx, -dz) - listener.yaw;
  // Straight overhead or below has no side; a sound behind is shaded.
  const level = distance > 1e-3 ? flat / distance : 0;
  const behind = Math.max(0, -Math.cos(bearing)) * level;
  const gain = Math.min(1, (size / Math.max(distance, size)) ** ROLLOFF);
  return {
    distance,
    pan: clamp(Math.sin(bearing) * level * 0.9, -0.9, 0.9),
    gain,
    cutoff: clamp(18000 * Math.exp(-distance / AIR), 1100, 18000) * (1 - 0.4 * behind),
    delay: Math.min(distance / SPEED_OF_SOUND, MAX_DELAY),
    wet: 0.3 * gain ** 0.4,
    width: clamp(size / Math.max(distance, 1), 0.15, 1),
  };
}

/** A placed sound's input. Voices connect to `input` dry and pan themselves by up to `width`. */
export interface Placed {
  input: AudioNode;
  width: number;
  /** When the sound first reaches the listener. */
  arrives: number;
  hearing: Hearing;
}

/**
 * A bus that places everything fed into it for `seconds` from `t`, then takes itself apart.
 * The hall send is taken after the air and the pan, so the reverb comes from where the sound is.
 */
export function place(rig: Rig, out: AudioNode, listener: Listener, at: Point, t: number, o: { size: number; seconds: number; level?: number }): Placed {
  const { ctx } = rig;
  const h = hear(listener, at, o.size);
  const level = o.level ?? 1;
  // Always two channels: a delay line whose input changes from stereo to mono as panned voices end resets, and clicks.
  const delay = new DelayNode(ctx, { delayTime: h.delay, maxDelayTime: MAX_DELAY + 0.05, channelCount: 2, channelCountMode: 'explicit' });
  const air = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: h.cutoff, Q: 0.5 });
  const pan = new StereoPannerNode(ctx, { pan: h.pan });
  const direct = new GainNode(ctx, { gain: level * h.gain });
  const send = new GainNode(ctx, { gain: level * h.wet });
  delay.connect(air).connect(pan);
  pan.connect(direct).connect(out);
  pan.connect(send).connect(rig.reverbIn);
  const input = transient(rig, delay, t + o.seconds + h.delay + 0.1, [delay, air, pan, direct, send]);
  return { input, width: h.width, arrives: t + h.delay, hearing: h };
}
