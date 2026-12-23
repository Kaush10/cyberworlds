import type { AudioCue, AudioDirector, AudioFrame, RealmScore } from './contract';
import { createAudioEngine, type AudioEngine } from './engine';

const PUMP_MS = 50;

/**
 * The browser-facing director. Until `unlock` it only remembers the latest state;
 * afterwards it owns one AudioContext, pumps the engine on a timer and sleeps while the page is hidden.
 */
export function createAudioDirector(): AudioDirector {
  let ctx: AudioContext | null = null;
  let engine: AudioEngine | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let score: RealmScore | null = null;
  let stems: readonly number[] = [0, 0, 0];
  let frame: AudioFrame | null = null;
  let volume = 1;

  const startPump = () => {
    if (timer === null && engine) {
      const running = engine;
      timer = setInterval(() => running.pump(), PUMP_MS);
    }
  };
  const stopPump = () => {
    if (timer !== null) clearInterval(timer);
    timer = null;
  };

  const onVisibility = () => {
    if (!ctx) return;
    if (document.hidden) {
      stopPump();
      void ctx.suspend();
    } else {
      void ctx.resume().then(startPump);
    }
  };

  return {
    async unlock() {
      if (!ctx) {
        ctx = new AudioContext({ latencyHint: 'playback' });
        engine = createAudioEngine(ctx);
        engine.setVolume(volume);
        if (score) engine.setScore(score);
        engine.setStems(stems);
        if (frame) engine.update(frame);
        document.addEventListener('visibilitychange', onVisibility);
      }
      if (ctx.state !== 'running' && !document.hidden) await ctx.resume();
      engine!.pump();
      startPump();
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
      if (ctx?.state === 'running') engine!.cue(cue);
    },
    setVolume(master) {
      volume = master;
      engine?.setVolume(master);
    },
  };
}
