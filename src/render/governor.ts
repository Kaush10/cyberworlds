import type { Profile } from './contract';

const ORDER: readonly Profile['name'][] = ['high', 'medium', 'low'];
const WINDOW_SECONDS = 2.5;
const TOO_SLOW = 1 / 46;
const COMFORTABLE = 1 / 57;

/** Keeps the frame rate up in Auto by trading resolution first and features second. It never raises features back mid-journey. */
export class FrameGovernor {
  profile: Profile['name'] = 'high';
  private scale = 1;
  private spent = 0;
  private frames = 0;
  private settle = 0;

  /** A fresh stage compiles as it first draws, and loading hitches are not evidence about the GPU. */
  rest(): void {
    this.settle = 3;
    this.spent = 0;
    this.frames = 0;
  }

  observe(dt: number, current: Profile['name']): { profile: Profile['name']; scale: number } {
    if (this.settle > 0) {
      this.settle -= dt;
      return { profile: current, scale: this.scale };
    }
    this.spent += dt;
    this.frames++;
    if (this.spent < WINDOW_SECONDS) return { profile: current, scale: this.scale };
    const mean = this.spent / this.frames;
    this.spent = 0;
    this.frames = 0;
    if (mean > TOO_SLOW) {
      if (this.scale > 0.75) this.scale = Math.max(0.7, this.scale - 0.15);
      else {
        const next = ORDER[ORDER.indexOf(current) + 1];
        if (next) {
          this.profile = next;
          this.scale = 1;
        }
      }
    } else if (mean < COMFORTABLE && this.scale < 1) this.scale = Math.min(1, this.scale + 0.05);
    return { profile: this.profile, scale: this.scale };
  }
}
