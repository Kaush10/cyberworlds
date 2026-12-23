import type { Piece, RenderContext } from './contract';

export function createSpray(_ctx: RenderContext): Piece {
  return { update: () => {}, dispose: () => {} };
}
