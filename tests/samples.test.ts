import { Group, Mesh, MeshBasicMaterial } from 'three';
import { expect, it } from 'vitest';
import { Samples } from '../src/render/samples';

it('omits fine details from the reflection without revealing hidden parts in the main view', () => {
  const samples = new Samples();
  const wall = new MeshBasicMaterial();
  const trim = new MeshBasicMaterial({ userData: { small: true } });
  const hidden = new MeshBasicMaterial({ userData: { small: true }, visible: false });
  samples.adopt(new Group().add(new Mesh(undefined, [wall, trim, hidden]), new Mesh(undefined, trim)));
  const visible = () => [wall.visible, trim.visible, hidden.visible];
  samples.mirrored(() => expect(visible()).toEqual([true, false, false]));
  expect(visible()).toEqual([true, true, false]);
});
