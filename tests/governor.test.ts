import { describe, expect, it } from 'vitest';
import { FrameGovernor } from '../src/render/governor';

const play = (governor: FrameGovernor, seconds: number, frameMs: number) => {
  let last = { profile: governor.profile, scale: 1 };
  for (let t = 0; t < seconds; t += frameMs / 1000) last = governor.observe(frameMs / 1000, last.profile);
  return last;
};

describe('frame governor', () => {
  it('does not mistake the compile hitch of a fresh stage for a slow GPU', () => {
    const governor = new FrameGovernor();
    governor.rest();
    expect(play(governor, 12, 20)).toEqual({ profile: 'high', scale: 1 });
    // A restart or a journey to another realm builds a new stage, whose first frames compile shaders.
    governor.rest();
    for (let i = 0; i < 3; i++) governor.observe(0.25, 'high');
    expect(play(governor, 6, 20)).toEqual({ profile: 'high', scale: 1 });
  });

  it('trades resolution first, then features, on a GPU that really is slow', () => {
    const governor = new FrameGovernor();
    governor.rest();
    expect(play(governor, 6, 30).scale).toBeLessThan(1);
    expect(play(governor, 12, 30).profile).toBe('medium');
  });
});
