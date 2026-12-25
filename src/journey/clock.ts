/** No frame plays more than this, seconds: a page that slept goes on from where it was. */
const MOST = 0.1;

/**
 * Even time out of uneven callbacks. A screen shows frames at an even pace, but a browser may call for them long, short,
 * long, short about it, and a ship moved by those steps shudders. So a frame plays the usual step of late, and what that
 * leaves over or short is made up over the next few.
 */
export class Clock {
  private usual = 1 / 60;
  /** Time that has passed and has not been played. */
  private owed = 0;

  step(passed: number): number {
    if (passed >= MOST) {
      this.owed = 0;
      return MOST;
    }
    this.usual += (passed - this.usual) * 0.05;
    this.owed += passed;
    const dt = Math.max(0, this.usual + (this.owed - this.usual) * 0.05);
    this.owed -= dt;
    return dt;
  }
}
