import { describe, expect, it } from 'vitest';
import { FrameGovernor, guessProfile } from '../src/render/governor';

const play = (governor: FrameGovernor, seconds: number, frameMs: number) => {
  let last = { profile: governor.profile, scale: 1 };
  for (let t = 0; t < seconds; t += frameMs / 1000) last = governor.observe(frameMs / 1000, last.profile);
  return last;
};

describe('frame governor', () => {
  it('does not mistake the compile hitch of a fresh stage for a slow GPU', () => {
    const governor = new FrameGovernor('high');
    governor.rest();
    expect(play(governor, 12, 20)).toEqual({ profile: 'high', scale: 1 });
    // A restart or a journey to another realm builds a new stage, whose first frames compile shaders.
    governor.rest();
    for (let i = 0; i < 3; i++) governor.observe(0.25, 'high');
    expect(play(governor, 6, 20)).toEqual({ profile: 'high', scale: 1 });
  });

  it('trades resolution first, then features, on a GPU that really is slow', () => {
    const governor = new FrameGovernor('high');
    governor.rest();
    expect(play(governor, 6, 30).scale).toBeLessThan(1);
    expect(play(governor, 12, 30).profile).toBe('medium');
  });

  it.each([
    ['ANGLE (AMD, AMD Radeon RX 9070 XT Direct3D11 vs_5_0 ps_5_0, D3D11)', false, 'high'],
    ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Laptop GPU Direct3D11 vs_5_0 ps_5_0, D3D11)', false, 'high'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', false, 'high'],
    ['ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', false, 'high'],
    ['ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', false, 'medium'],
    ['ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', false, 'medium'],
    ['Apple GPU', true, 'medium'],
    ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', false, 'low'],
  ] as const)('starts %s where it can keep up', (graphics, handheld, profile) => {
    expect(guessProfile(graphics, handheld)).toBe(profile);
  });
});
