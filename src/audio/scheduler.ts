/**
 * One look-ahead clock for every musical layer. Bars are generated as they come within reach,
 * their notes wait in a time-ordered queue, and each note is handed to the synth only when it is
 * inside the look-ahead window, so nodes are never created long before they sound.
 */
export interface Scheduler {
  start(time: number, barLength: number, onBar: (bar: number, time: number) => void): void;
  stop(): void;
  at(time: number, run: (time: number) => void): void;
  pump(now: number): void;
  /** Time of the next beat boundary at or after `time`, or `time` itself when stopped. */
  nextBeat(time: number, beatsPerBar: number): number;
}

export type At = Scheduler['at'];

interface Pending {
  time: number;
  run: (time: number) => void;
}

export function createScheduler(lookahead: number): Scheduler {
  let queue: Pending[] = [];
  let origin = 0;
  let barLength = 0;
  let bar = 0;
  let onBar: ((bar: number, time: number) => void) | null = null;

  return {
    start(time, length, handler) {
      queue = [];
      origin = time;
      barLength = length;
      bar = 0;
      onBar = handler;
    },
    stop() {
      queue = [];
      onBar = null;
    },
    at(time, run) {
      let i = queue.length;
      while (i > 0 && queue[i - 1]!.time > time) i--;
      queue.splice(i, 0, { time, run });
    },
    pump(now) {
      const horizon = now + lookahead;
      if (onBar) {
        // A throttled timer can fall bars behind; skip ahead rather than flood the past.
        if (origin + (bar + 1) * barLength < now) bar = Math.ceil((now - origin) / barLength);
        while (origin + bar * barLength < horizon) {
          onBar(bar, origin + bar * barLength);
          bar++;
        }
      }
      while (queue.length > 0 && queue[0]!.time < horizon) {
        const next = queue.shift()!;
        if (next.time >= now - 0.05) next.run(Math.max(next.time, now));
      }
    },
    nextBeat(time, beatsPerBar) {
      if (!onBar) return time;
      const beat = barLength / beatsPerBar;
      return origin + Math.ceil((time - origin) / beat - 1e-6) * beat;
    },
  };
}
