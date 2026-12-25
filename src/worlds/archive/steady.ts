import type { WorldEye } from '../../sim/world/eye';
import type { Frame } from '../../sim/world/frame';
import { add, len, scale, sub, v3, type Vec3 } from '../../sim/world/space';

/** Metres a second about the Voyager that an eye may move of itself; what is faster came from a plate it slipped through. */
const QUICKEST = 25;
/** 1/s: how such a slip is let out again. */
const LETS_OUT = 3.5;

/** The wall and the machine are of plates a metre thick, and the eye, pushed off one side of a plate, may find itself on the other. That step is spread over a moment. */
export class Steady {
  private was?: { eye: Vec3; at: Vec3; staged: boolean };
  private owed = v3();

  /** `staged`: the story holds the eye, and moves it as fast as it likes. */
  step(view: WorldEye['view'], frame: Frame, { at, vel }: { at: Vec3; vel: Vec3 }, staged: boolean, dt: number): void {
    const eye = view.position;
    if (this.was && !staged && !this.was.staged) {
      const moved = sub(eye, this.was.eye);
      const slip = sub(moved, sub(at, this.was.at));
      const most = QUICKEST * dt;
      // A line that catches a body moves the body and not the eye: that is no slip of the eye's.
      if (len(slip) > most && len(moved) > most + len(vel) * dt) this.owed = sub(this.owed, scale(slip, 1 - (most * 0.2) / len(slip)));
    }
    this.was = { eye, at: { ...at }, staged };
    this.owed = scale(this.owed, Math.exp(-LETS_OUT * dt));
    // Easing must not take the lens back through a plate the chase camera just cleared.
    const next = add(eye, this.owed);
    const wall = frame.nearest(next, 1);
    if (wall.t === 1) view.position = next;
    else {
      const clear = add(next, scale(wall.normal, 1 - wall.t));
      if (frame.nearest(clear, 0.8).t >= 0.8) view.position = clear;
    }
  }
}
