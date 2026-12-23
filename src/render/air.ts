import type { Piece, RenderContext } from './contract';

export function createAir(_ctx: RenderContext): Piece {
  return { update: () => {}, dispose: () => {} };
}
