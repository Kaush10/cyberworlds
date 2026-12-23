import type { Piece, RenderContext } from './contract';
import { createBeacons } from './beacons';
import { createGrab } from './fx';
import { createPassage } from './passage';
import { createPortal, gateFrame } from './portal';
import { createPulse } from './pulse';
import { createWakeClock } from './waking';

/**
 * Everything the realm's magic draws: the pulse, the relays and tuning stones waking, and the Meridian Gate.
 * It reads only the sim's state, so a resumed save shows what is already awake without replaying it.
 */
export function createResonance(ctx: RenderContext): Piece {
  const grab = createGrab(ctx.shared);
  const clock = createWakeClock(ctx.game.world);
  const parts = [createPortal(ctx, clock), createPassage(ctx, clock, gateFrame(ctx.realm)), createPulse(ctx, grab), createBeacons(ctx, clock)];
  return {
    update(frame) {
      grab.frame();
      clock.update(frame.dt);
      for (const part of parts) part.update(frame);
    },
    event(e) {
      for (const part of parts) part.event?.(e);
    },
    dispose() {
      for (const part of parts) part.dispose();
      grab.dispose();
    },
  };
}
