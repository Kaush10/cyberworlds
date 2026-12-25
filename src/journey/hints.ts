import type { Hands } from '../sim/world/voyager';
import { el } from './dom';
import type { PlayerHands } from './hands';

type Device = PlayerHands['device'];

/** What the hands must find out for themselves, in the order it is wanted. */
const LESSONS: readonly { does: string; keys: Record<Device, string>; done: (hands: Hands) => boolean; takes: number }[] = [
  { does: 'Fly', keys: { keyboard: 'W A S D', gamepad: 'Left stick', touch: 'Left thumb' }, done: (h) => Math.abs(h.steer) > 0.2 || Math.abs(h.throttle) > 0.2, takes: 0.9 },
  { does: 'Fold and dive', keys: { keyboard: 'Space', gamepad: 'A', touch: 'Upper key' }, done: (h) => h.leap, takes: 0 },
  { does: 'Call', keys: { keyboard: 'E', gamepad: 'X', touch: 'Lower key' }, done: (h) => h.signal, takes: 0 },
];
/** Seconds of flight before the first, between two, and that one stands if nobody does it. */
const FIRST = 5;
const REST = 3.5;
const STANDS = 11;

/** One line at a time at the foot of the picture, gone as soon as the hands have done what it says. */
export class Hints {
  readonly node = el('p', 'hint');
  private lesson = LESSONS.length;
  private wait = 0;
  private stood = 0;
  private did = 0;

  begin(): void {
    this.lesson = 0;
    this.wait = FIRST;
    this.stood = this.did = 0;
  }

  end(): void {
    this.lesson = LESSONS.length;
    this.node.classList.remove('is-shown');
  }

  step(hands: Hands, device: Device, dt: number): void {
    const lesson = LESSONS[this.lesson];
    if (!lesson) return;
    if (lesson.done(hands) && this.stood > 0) this.did += dt;
    if ((this.wait -= dt) > 0) return;
    if (!this.stood) {
      this.node.replaceChildren(el('b', '', lesson.keys[device]), lesson.does);
      this.node.classList.add('is-shown');
    }
    this.stood += dt;
    if (this.did <= lesson.takes && this.stood < STANDS) return;
    this.node.classList.remove('is-shown');
    this.lesson++;
    this.wait = REST;
    this.stood = this.did = 0;
  }
}
