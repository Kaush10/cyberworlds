import { type Texture, Vector2 } from 'three';
import type { RenderContext } from './contract';
import { BLOOM_THRESHOLD, createBloom } from './post/bloom';
import { EDGE } from './post/edge';
import { createFocus, type Focus } from './post/focus';
import { COMPOSITE } from './post/grade';
import { createLens } from './post/lens';
import { halfFloatTarget, pass, Quad } from './post/quad';
import { createShafts } from './post/shafts';

export interface Post {
  /** Reads the finished linear HDR frame and writes the final image to the canvas. */
  render(color: Texture, depth: Texture): void;
  setSize(width: number, height: number): void;
  dispose(): void;
  /** Photo Mode depth of field. Null, the default, skips it entirely. */
  focus: Focus | null;
}

/** Share of the frame's over-threshold energy that the bloom spreads out. */
const BLOOM_STRENGTH = 0.07;

/**
 * shafts (low res) -> bloom pyramid (half res) -> sun visibility (one texel) -> bokeh (half res, Photo Mode only)
 * -> composite: defocus, shafts up by depth, bloom, lens, exposure, filmic curve, grade -> edge filter and grain to the canvas.
 */
export function createPost(ctx: RenderContext): Post {
  const { renderer, profile, shared } = ctx;
  const quad = new Quad(renderer);
  const shafts = profile.shafts > 0 && profile.shadow > 0 ? createShafts(ctx, quad) : null;
  const bloom = profile.bloom ? createBloom(quad) : null;
  const lens = createLens(ctx, quad);
  const defocus = createFocus(ctx, quad);
  const graded = halfFloatTarget();

  const composite = pass(
    COMPOSITE,
    {
      uColor: { value: null },
      uDepth: { value: null },
      uShafts: { value: shafts?.texture ?? null },
      uBloom: { value: bloom?.texture ?? null },
      uDefocus: { value: defocus.texture },
      uClip: shared.uClip,
      uSunColor: shared.uSunColor,
      uAwaken: shared.uAwaken,
      uExposure: { value: 1 },
      uBloomStrength: { value: BLOOM_STRENGTH },
      uThreshold: { value: BLOOM_THRESHOLD },
      ...lens.uniforms,
      ...defocus.uniforms,
    },
    { SHAFTS: shafts ? 1 : 0, BLOOM: bloom ? 1 : 0 },
  );
  const edge = pass(EDGE, { uSource: { value: graded.texture }, uTexel: { value: new Vector2() }, uFrame: { value: 0 } });
  const c = composite.uniforms;

  return {
    focus: null,
    render(color, depth) {
      const exposure = renderer.toneMappingExposure;
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      shafts?.render(depth);
      bloom?.render(color, exposure);
      lens.render(depth);
      defocus.render(color, depth, this.focus);
      c.uColor!.value = color;
      c.uDepth!.value = depth;
      c.uExposure!.value = exposure;
      quad.draw(composite, graded);
      edge.uniforms.uFrame!.value = (edge.uniforms.uFrame!.value + 1) % 65536;
      quad.draw(edge, null);
      renderer.autoClear = autoClear;
    },
    setSize(width, height) {
      shafts?.setSize(width, height);
      bloom?.setSize(width, height);
      defocus.setSize(width, height);
      graded.setSize(width, height);
      edge.uniforms.uTexel!.value.set(1 / width, 1 / height);
    },
    dispose() {
      shafts?.dispose();
      bloom?.dispose();
      lens.dispose();
      defocus.dispose();
      composite.dispose();
      edge.dispose();
      graded.dispose();
      quad.dispose();
    },
  };
}
