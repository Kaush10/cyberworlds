import { type PerspectiveCamera, Vector3 } from 'three';
import { createReverb } from '../../audio/reverb';
import { createRig, noiseSource, panner, retire, type Rig } from '../../audio/voices';
import { BEAT } from './beat';
import type { WorldInfo } from './shape';

/** The partials of a hammer: a frame of iron a hundred and sixty metres high, struck. Hz, loudness, seconds to die. */
const IRON = [[46, 0.6, 1.3], [71, 0.36, 1.1], [117, 0.3, 0.9], [186, 0.34, 0.9], [283, 0.3, 1.1], [431, 0.22, 0.9], [677, 0.13, 0.7], [1043, 0.07, 0.5]] as const;
/** The bowl throws the blow back this many beats later, so it always answers in time. */
const ANSWER = 0.5;
const HALL = 0x5e11;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/**
 * What the forge sounds like: every blow of the hammers, all of them at once, the bowl's answer half a beat later, the
 * feet of the files that land with it, and the fire under it all. Sound is slower than light and the bowl is kilometres
 * wide, but the beat never changes, so a blow is heard as the one that is seen falls: nobody can tell it is an older one.
 * Hand the result every stretch of the world's time once. `out` is a dry input of a master.
 */
export function beatHeard(ctx: BaseAudioContext, out: AudioNode, info: Pick<WorldInfo, 'hammers' | 'files'>): (from: number, seconds: number, when: number, camera: PerspectiveCamera) => void {
  // The bowl's own long hall, over whatever master `out` goes into.
  const hall = createReverb(ctx, HALL);
  hall.output.connect(out);
  const foley = { dry: out, send: hall.input };
  const rig = createRig(ctx, foley.send, HALL);
  const blow = ctx.createGain();
  blow.connect(foley.dry);
  blow.connect(new GainNode(ctx, { gain: 0.5 })).connect(foley.send);
  // The far wall's answer, then the near one's, duller each time.
  const answer = new DelayNode(ctx, { delayTime: ANSWER * BEAT, maxDelayTime: 2 });
  const dull = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 640, Q: 0.4 });
  const thin = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 60, Q: 0.4 });
  blow.connect(answer).connect(dull).connect(thin);
  thin.connect(new GainNode(ctx, { gain: 0.22 })).connect(foley.dry);
  thin.connect(new GainNode(ctx, { gain: 0.3 })).connect(foley.send);
  thin.connect(new GainNode(ctx, { gain: 0.3 })).connect(answer);

  const fire = noiseSource(rig);
  const low = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 110, Q: 0.3 });
  fire.connect(low).connect(new GainNode(ctx, { gain: 0.1 })).connect(foley.dry);
  fire.start();

  const { hammers, files } = info;
  const at = Array.from({ length: hammers.n }, (_, i) => new Vector3(...hammers.along).multiplyScalar(i * hammers.step).add(new Vector3(...hammers.at)));
  const middle = at[at.length >> 1]!;
  const [eye, side, to] = [new Vector3(), new Vector3(), new Vector3()];
  const pan = (p: Vector3) => {
    to.subVectors(p, eye);
    return clamp((to.dot(side) / Math.max(to.length(), 1)) * 0.8, -0.8, 0.8);
  };
  const near = (f: (typeof files)[number]) => {
    if (f.arc) return Math.hypot(Math.hypot(eye.x, eye.z) - f.arc, eye.y - f.p0[1]);
    const [a, b] = [new Vector3(...f.p0), new Vector3(...(f.p1 as readonly [number, number, number]))];
    const u = clamp(to.subVectors(eye, a).dot(b.clone().sub(a)) / a.distanceToSquared(b), 0, 1);
    return a.lerp(b, u).distanceTo(eye);
  };

  return (from, seconds, when, camera) => {
    camera.updateMatrixWorld();
    eye.setFromMatrixPosition(camera.matrixWorld);
    side.setFromMatrixColumn(camera.matrixWorld, 0);
    for (let n = Math.ceil(from / BEAT); n * BEAT < from + seconds; n++) {
      const t = when + n * BEAT - from;
      if (t < 0) continue;
      const d = middle.distanceTo(eye);
      // All eleven at once, wherever one stands in the bowl; and the one beside the ear, if there is one.
      strike(rig, blow, t, 0.42 * Math.min(1, (900 / Math.max(d, 1)) ** 0.5), clamp(9000 * Math.exp(-d / 2200), 1500, 7000), pan(middle));
      const one = at.reduce((a, b) => (a.distanceToSquared(eye) < b.distanceToSquared(eye) ? a : b));
      const e = one.distanceTo(eye);
      if (e < 500) {
        strike(rig, blow, t, 0.5 * Math.min(1, 50 / e), 9000, pan(one));
        hiss(rig, foley.dry, t + 0.12 * BEAT, 0.1 * Math.min(1, 60 / e), pan(one));
      }
      const feet = files.reduce((m, f) => Math.min(m, near(f)), 1e9);
      if (feet < 200) tread(rig, foley.dry, t, 0.22 * Math.min(1, 14 / feet), n);
    }
  };
}

/** One blow: the iron rings, the pier takes it, and scale flies off the billet. */
function strike(rig: Rig, out: AudioNode, t: number, level: number, bright: number, where: number) {
  const { ctx } = rig;
  const air = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: bright, Q: 0.4 });
  const p = panner(rig, where);
  air.connect(p).connect(out);
  const nodes: AudioNode[] = [air, p];
  const ringing = IRON.map(([hz, loud, tau]) => {
    const o = new OscillatorNode(ctx, { frequency: hz * 1.5 });
    o.frequency.setValueAtTime(hz * (hz < 100 ? 1.7 : 1.02), t);
    o.frequency.exponentialRampToValueAtTime(hz, t + 0.07);
    const amp = new GainNode(ctx, { gain: 0 });
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(loud * level, t + 0.004);
    amp.gain.setTargetAtTime(0, t + 0.004, tau / 3);
    o.connect(amp).connect(air);
    o.start(t);
    nodes.push(amp);
    return o;
  });
  const burst = noiseSource(rig);
  const amp = new GainNode(ctx, { gain: 0 });
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(level * 2.2, t + 0.002);
  amp.gain.setTargetAtTime(level * 0.5, t + 0.002, 0.02);
  amp.gain.setTargetAtTime(0, t + 0.06, 0.14);
  burst.connect(amp).connect(air);
  burst.start(t, 0.3);
  nodes.push(amp);
  retire(rig, [burst, ...ringing], nodes, t + 3);
}

/** The ram let up again on its steam. */
function hiss(rig: Rig, out: AudioNode, t: number, level: number, where: number) {
  const { ctx } = rig;
  const band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 2600, Q: 0.5 });
  const amp = new GainNode(ctx, { gain: 0 });
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(level, t + 0.12);
  amp.gain.setTargetAtTime(0, t + 0.25, 0.12);
  const p = panner(rig, where);
  const s = noiseSource(rig);
  s.connect(band).connect(amp).connect(p).connect(out);
  s.start(t, 1.7);
  retire(rig, [s], [band, amp, p], t + 1);
}

/** Many feet coming down with the blow, and none quite with the next: stone pads on iron. */
function tread(rig: Rig, out: AudioNode, t: number, level: number, n: number) {
  const { ctx } = rig;
  for (let i = 0; i < 9; i++) {
    const own = (i * 0.618 + (n & 63) * 0.37) % 1;
    const at = t + 0.004 + 0.075 * own;
    const band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 190 + 420 * ((own * 7) % 1), Q: 1.6 });
    const amp = new GainNode(ctx, { gain: 0 });
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(level * (0.5 + own), at + 0.003);
    amp.gain.setTargetAtTime(0, at + 0.003, 0.03);
    const p = panner(rig, own * 1.4 - 0.7);
    const s = noiseSource(rig);
    s.connect(band).connect(amp).connect(p).connect(out);
    s.start(at, own * 4);
    retire(rig, [s], [band, amp, p], at + 0.3);
  }
}
