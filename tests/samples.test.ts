import { Matrix3 } from 'three';
import { describe, expect, it } from 'vitest';
import { glassMaterial } from '../src/render/matter';
import { endsEarly } from '../src/render/samples';
import { lensGlass } from '../src/worlds/meridian/starglass';

const STOP = 'if (uFirst > 0.5) return;';

describe('a shader cut short for the depth of a scene', () => {
  it('stops at once when nothing in it can be cut away', () => {
    expect(endsEarly('float f() { return 1.0; }\nvoid shade() { gl_FragColor = vec4(f()); }')).toContain(`void shade() { ${STOP} gl_FragColor`);
  });

  it('stops only after its last discard, so holes stay holes', () => {
    const cut = endsEarly('void shade() {\n  if (a) discard;\n  if (b) discard;\n  gl_FragColor = vec4(1.0);\n}')!;
    expect(cut.split(STOP)).toHaveLength(2);
    expect(cut.indexOf(STOP)).toBeGreaterThan(cut.lastIndexOf('discard;'));
    expect(cut.indexOf(STOP)).toBeLessThan(cut.indexOf('gl_FragColor'));
  });

  it('leaves out a shader that discards in a helper', () => {
    expect(endsEarly('void hole() { if (a) discard; }\nvoid shade() { hole(); gl_FragColor = vec4(1.0); }')).toBeNull();
  });

  it('holds for the glass of the lens, the largest surface of World I', () => {
    const places = { uRingInv: { value: new Matrix3() }, uStill: { value: 1 } };
    const glass = lensGlass(glassMaterial({}, 0, 1, new Matrix3(), { value: 1 }), places).fragmentShader;
    expect(glass.match(/discard;/g)).toHaveLength(2);
    expect(endsEarly(glass.replace('void main()', 'void shade()'))).toContain(STOP);
  });
});
