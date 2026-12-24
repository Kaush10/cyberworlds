import { Color, Matrix4, PerspectiveCamera, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { type Lamp, LampField, MAX_LAMPS } from '../src/render/lamplight'

const lamp = (x: number, z: number, lit = 1): Lamp => ({ at: new Vector3(x, 2, z), color: new Color(1, 0.5, 0.2), lit, reach: 9 })
const eye = new PerspectiveCamera(60, 1.6, 0.5, 1000)
eye.position.set(0, 2, 0)

it('puts the lamps that are carried first, for the stone that has the others baked in', () => {
  const f = new LampField([lamp(0, -3), lamp(1, -6)])
  f.set(eye, [lamp(-1, -20), lamp(1, -12, 0)], [new Matrix4()])
  expect(f.uniforms.uLampN.value).toBe(3)
  expect(f.uniforms.uLampOwn.value).toBe(1)
  expect(f.uniforms.uLampP.value[0]!.z).toBe(-20)
  f.dark()
  expect(f.uniforms.uLampOwn.value + f.uniforms.uLampN.value + f.uniforms.uBodiesN.value).toBe(0)
})

it('leaves out only lamps whose light cannot fall in the frame', () => {
  const f = new LampField([])
  f.set(eye, [lamp(0, -10), lamp(-14, -10), lamp(60, -10), lamp(0, 5)], [])
  const shown = f.uniforms.uLampP.value.slice(0, f.uniforms.uLampN.value).map((p) => `${p.x},${p.z}`)
  expect(shown).toContain('0,-10')
  expect(shown).toContain('-14,-10')
  expect(shown).not.toContain('60,-10')
})

it('fades the furthest out before the list is full, so that none comes on at once', () => {
  const f = new LampField([])
  f.set(eye, Array.from({ length: MAX_LAMPS + 4 }, (_, i) => lamp(0, -5 - i)), [])
  expect(f.uniforms.uLampN.value).toBe(MAX_LAMPS)
  expect(f.uniforms.uLampC.value[MAX_LAMPS - 1]!.x).toBeLessThan(0.3)
  expect(f.uniforms.uLampC.value[0]!.x).toBe(1)
})
