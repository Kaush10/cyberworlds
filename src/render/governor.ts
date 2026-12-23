import type { Profile } from './contract';

const ORDER: readonly Profile['name'][] = ['high', 'medium', 'low'];
const WINDOW_SECONDS = 2.5;
const TOO_SLOW = 1 / 46;
const COMFORTABLE = 1 / 57;
/** Seconds of script in a frame above which the processor, not the graphics, sets the pace. */
const BUSY = 0.014;
/** How much shorter frames must get for a smaller picture to count as having helped. */
const HELPED = 0.93;

/** A first guess at what the graphics can carry, so few players ever see it corrected. */
export function guessProfile(graphics: string, handheld: boolean): Profile['name'] {
  if (/swiftshader|llvmpipe|basic render|software/i.test(graphics)) return 'low';
  if (handheld || /intel(?!.*\barc\b)|radeon(\(tm\))? (vega \d+ )?graphics|mali|adreno|powervr/i.test(graphics)) return 'medium';
  return 'high';
}

/**
 * Keeps the frame rate up in Auto by trading resolution first and features second. It never raises features back
 * mid-journey. A screen or a battery saver that caps frames looks just like slow graphics, except that a smaller picture
 * does nothing for it: then the full picture comes back and stays.
 */
export class FrameGovernor {
  private scale = 1;
  private spent = 0;
  private worked = 0;
  private frames = 0;
  /** Mean frame time before the picture was first made smaller. */
  private full = 0;
  private capped = false;
  private settle = 0;

  constructor(public profile: Profile['name']) {}

  /** A fresh stage compiles as it first draws, and loading hitches are not evidence about the GPU. */
  rest(): void {
    this.settle = 3;
    this.spent = 0;
    this.worked = 0;
    this.frames = 0;
    this.capped = false;
  }

  /** Gives up on the profile it asked for and keeps the one on show. */
  settleFor(shown: Profile['name']): void {
    this.profile = shown;
    this.rest();
  }

  /** `dt` is the time since the last frame and `work` the script time spent on this one, both in seconds. */
  observe(dt: number, work: number, current: Profile['name']): { profile: Profile['name']; scale: number } {
    if (this.settle > 0) {
      this.settle -= dt;
      return { profile: current, scale: this.scale };
    }
    this.spent += dt;
    this.worked += work;
    this.frames++;
    if (this.spent < WINDOW_SECONDS) return { profile: current, scale: this.scale };
    const mean = this.spent / this.frames;
    const busy = this.worked / this.frames > BUSY;
    this.spent = 0;
    this.worked = 0;
    this.frames = 0;
    if (mean <= TOO_SLOW) {
      this.capped = false;
      if (mean < COMFORTABLE && this.scale < 1) this.scale = Math.min(1, this.scale + 0.05);
    } else if (busy || (this.scale < 0.75 && mean < this.full * HELPED)) this.stepDown(current);
    else if (this.scale < 0.75) {
      this.scale = 1;
      this.capped = true;
    } else if (!this.capped) {
      if (this.scale === 1) this.full = mean;
      this.scale = Math.max(0.7, this.scale - 0.15);
    }
    return { profile: this.profile, scale: this.scale };
  }

  private stepDown(current: Profile['name']): void {
    const next = ORDER[ORDER.indexOf(current) + 1];
    if (!next) return;
    this.profile = next;
    this.scale = 1;
  }
}
