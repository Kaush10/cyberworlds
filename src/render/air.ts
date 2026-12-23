import type { AirKit } from './airkit';
import { createBirds } from './birds';
import { createGiants } from './giants';
import { createMotes } from './motes';
import type { Piece, RenderContext } from './contract';
import { createStreams } from './streams';
import { createThermals } from './thermals';

/** Everything that lives in the air: updrafts, sky rivers, birds, the great gliders, dust and wind. */
export function createAir(ctx: RenderContext): Piece {
  const kit: AirKit = { shared: ctx.shared, clock: { value: 0 }, density: Math.max(ctx.profile.density, 0.3) };
  const isOpen = ctx.game.world.isOpen;
  const parts: Piece[] = [createThermals(ctx, kit, isOpen), createStreams(ctx, kit, isOpen), createBirds(ctx, kit), createGiants(ctx, kit), createMotes(ctx, kit)];
  return {
    update(frame) {
      kit.clock.value += frame.dt;
      for (const part of parts) part.update(frame);
    },
    dispose() {
      for (const part of parts) part.dispose();
    },
  };
}
