import type { Piece, RenderContext } from './contract';
import { createBeacons } from './beacons';
import { createGrab } from './fx';
import { createPortal } from './portal';
import { createPulse } from './pulse';
import { createWakeClock } from './waking';

/**
 * Everything the realm's magic draws: the pulse, the relays and tuning stones waking, and the Meridian Gate.
 * It reads only the sim's state, so a resumed save shows what is already awake without replaying it.
 */
export function createResonance(ctx: RenderContext): Piece {
  const grab = createGrab(ctx.shared);
  const clock = createWakeClock(ctx.game.world);
  const parts = [createPortal(ctx, grab, clock), createPulse(ctx, grab), createBeacons(ctx, clock)];
  return {
    update(frame) {
      grab.frame();
      clock.update(frame.dt);
      for (const part of parts) part.update(frame);
    },
    dispose() {
      for (const part of parts) part.dispose();
      grab.dispose();
    },
  };
}
