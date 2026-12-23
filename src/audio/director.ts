import type { AudioCue, AudioDirector, AudioFrame, RealmScore } from './contract';
import { createAudioEngine, type AudioEngine } from './engine';

const PUMP_MS = 50;
/** Long enough for the volume fade to reach silence before the clock stops, so muting never clicks. */
const SUSPEND_MS = 250;

/**
 * The browser-facing director. Until `unlock` it only remembers the latest state and makes no sound at all;
 * afterwards it owns one AudioContext and pumps the engine on a timer. The context is suspended, costing
 * nothing, whenever the page is hidden or the volume is at zero.
 */
export function createAudioDirector(): AudioDirector {
  let ctx: AudioContext | null = null;
  let engine: AudioEngine | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let sleeping: ReturnType<typeof setTimeout> | null = null;
  let score: RealmScore | null = null;
  let stems: readonly number[] = [0, 0, 0];
  let frame: AudioFrame | null = null;
  let volume = 1;
  let lean = false;

  const audible = () => volume > 0 && !document.hidden;

  /** Runs the context and the pump when the player can hear them, and suspends both when not. */
  const sync = () => {
    if (!ctx || !engine) return;
    const running = engine;
    if (audible()) {
      if (sleeping !== null) clearTimeout(sleeping);
      sleeping = null;
      const start = () => {
        running.pump();
        timer ??= setInterval(() => running.pump(), PUMP_MS);
      };
      if (ctx.state === 'running') start();
      else void ctx.resume().then(() => audible() && start());
      return;
    }
    if (timer !== null) clearInterval(timer);
    timer = null;
    const context = ctx;
    sleeping ??= setTimeout(() => {
      sleeping = null;
      if (!audible()) void context.suspend();
    }, document.hidden ? 0 : SUSPEND_MS);
  };

  return {
    async unlock() {
      if (!ctx) {
        ctx = new AudioContext({ latencyHint: 'playback' });
        engine = createAudioEngine(ctx);
        engine.setVolume(volume);
        engine.setLean(lean);
        if (score) engine.setScore(score);
        engine.setStems(stems);
        if (frame) engine.update(frame);
        document.addEventListener('visibilitychange', sync);
      }
      if (audible() && ctx.state !== 'running') await ctx.resume();
      sync();
    },
    setScore(next) {
      score = next;
      engine?.setScore(next);
    },
    setStems(levels) {
      stems = [...levels];
      engine?.setStems(stems);
    },
    update(next) {
      frame = next;
      engine?.update(next);
    },
    cue(cue: AudioCue) {
      if (ctx?.state === 'running' && audible()) engine!.cue(cue);
    },
    setLean(next) {
      lean = next;
      engine?.setLean(lean);
    },
    setVolume(master) {
      volume = Math.max(0, Math.min(1, master));
      engine?.setVolume(volume);
      sync();
    },
  };
}
