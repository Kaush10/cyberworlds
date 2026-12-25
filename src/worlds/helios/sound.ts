import { type PerspectiveCamera, Vector3 } from 'three';
import { playTake } from '../../audio/coast';
import { recording } from '../../audio/recordings';
import { createRig, noiseSource, panner, retire, type Rig } from '../../audio/voices';
import type { Voice } from '../../journey/realm';
import { BEAT } from './beat';
import type { WorldInfo } from './shape';

export function forgeVoice(ctx: BaseAudioContext, out: AudioNode, info: WorldInfo, scene: { beat: number; work: number }): Voice {
  const forge = new GainNode(ctx, { gain: 1 });
  forge.connect(out);
  const heard = beatHeard(ctx, forge, info);
  let last = scene.beat * BEAT;
  return {
    ready: heard.ready,
    frame: (camera: PerspectiveCamera) => {
      const { beat, work } = scene;
      const now = beat * BEAT;
      if (now > last) heard(last, now - last, ctx.currentTime + 0.05, camera);
      last = now;
      forge.gain.setTargetAtTime(Math.max(0, work), ctx.currentTime, 0.4);
    },
    stop: () => forge.disconnect(),
  };
}

const HALL = 0x5e11;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** The room is in the recording. Its tail clears 270 ms before the next stroke. */
export function beatHeard(ctx: BaseAudioContext, out: AudioNode, info: Pick<WorldInfo, 'hammers' | 'files'>) {
  const rig = createRig(ctx, out, HALL);
  let hammer: AudioBuffer | undefined;
  const ready = recording(ctx, 'coast/hammer.mp3').then(take => { hammer = take; }).catch(error => console.warn(error));
  const fire = noiseSource(rig);
  const low = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 110, Q: 0.3 });
  fire.connect(low).connect(new GainNode(ctx, { gain: 0.1 })).connect(out);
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

  const play = (from: number, seconds: number, when: number, camera: PerspectiveCamera) => {
    camera.updateMatrixWorld();
    eye.setFromMatrixPosition(camera.matrixWorld);
    side.setFromMatrixColumn(camera.matrixWorld, 0);
    for (let n = Math.ceil(from / BEAT); n * BEAT < from + seconds; n++) {
      const t = when + n * BEAT - from;
      if (t < 0) continue;
      const d = middle.distanceTo(eye);
      // All eleven at once, wherever one stands in the bowl; and the one beside the ear, if there is one.
      if (hammer) playTake(out, hammer, t, 0.31 * Math.min(1, (900 / Math.max(d, 1)) ** 0.5), pan(middle), clamp(5200 * Math.exp(-d / 2200), 1100, 4200));
      const one = at.reduce((a, b) => (a.distanceToSquared(eye) < b.distanceToSquared(eye) ? a : b));
      const e = one.distanceTo(eye);
      if (e < 500) {
        if (hammer) playTake(out, hammer, t, 0.23 * Math.min(1, 50 / e), pan(one), 4800);
        hiss(rig, out, t + 0.12 * BEAT, 0.1 * Math.min(1, 60 / e), pan(one));
      }
      const feet = files.reduce((m, f) => Math.min(m, near(f)), 1e9);
      if (feet < 200) tread(rig, out, t, 0.22 * Math.min(1, 14 / feet), n);
    }
  };
  return Object.assign(play, { ready });
}

/** The ram let up again on its steam. */
function hiss(rig: Rig, out: AudioNode, t: number, level: number, where: number) {
  const { ctx } = rig;
  const band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1300, Q: 0.4 });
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
