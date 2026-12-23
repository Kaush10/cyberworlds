import { describe, expect, it } from 'vitest';
import { FrameGovernor, guessProfile } from '../src/render/governor';

/** Plays on a machine whose frames take as long as `frame` says, in milliseconds, at a resolution scale and profile. */
const play = (governor: FrameGovernor, seconds: number, frame: (scale: number, profile: string) => number, script = 4) => {
  let last = { profile: governor.profile, scale: 1 };
  for (let t = 0; t < seconds; ) {
    const dt = frame(last.scale, last.profile) / 1000;
    last = governor.observe(dt, script / 1000, last.profile);
    t += dt;
  }
  return last;
};

describe('frame governor', () => {
  it('does not mistake the compile hitch of a fresh stage for a slow GPU', () => {
    const governor = new FrameGovernor('high');
    governor.rest();
    expect(play(governor, 12, () => 20)).toEqual({ profile: 'high', scale: 1 });
    // A restart or a journey to another realm builds a new stage, whose first frames compile shaders.
    governor.rest();
    for (let i = 0; i < 3; i++) governor.observe(0.25, 0.2, 'high');
    expect(play(governor, 6, () => 20)).toEqual({ profile: 'high', scale: 1 });
  });

  it('trades resolution first, then features, on graphics that really are slow', () => {
    const slow = (scale: number, profile: string) => (profile === 'high' ? 10 + 40 * scale * scale : 14);
    const governor = new FrameGovernor('high');
    const first = play(governor, 4, slow);
    expect(first.profile).toBe('high');
    expect(first.scale).toBeLessThan(1);
    expect(play(governor, 12, slow)).toEqual({ profile: 'medium', scale: 1 });
  });

  it('keeps the full picture on a screen that only shows thirty frames a second', () => {
    const governor = new FrameGovernor('high');
    play(governor, 20, () => 1000 / 30);
    expect(play(governor, 60, () => 1000 / 30)).toEqual({ profile: 'high', scale: 1 });
  });

  it('drops features when the processor is what cannot keep up', () => {
    const governor = new FrameGovernor('high');
    expect(play(governor, 4, () => 30, 22).profile).toBe('medium');
  });

  it('settles at a smaller picture when there is nothing left to drop', () => {
    const governor = new FrameGovernor('low');
    const last = play(governor, 40, (scale) => 12 + 50 * scale * scale);
    expect(last.profile).toBe('low');
    expect(last.scale).toBeCloseTo(0.7);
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
