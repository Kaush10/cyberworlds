import { Vector3 } from 'three';
import { pose } from '../../src/voyager/pose';
import { CANOPY_AIR } from '../../src/worlds/canopy/hours';
import { CanopyStage } from '../../src/worlds/canopy/stage';
import { type View, Viewer } from '../shared/viewer';

/** World II in the game's renderer: ?q=high|medium&view=great. See proto/shared/viewer.ts for the keys. */
const viewer = new Viewer(document.querySelector('canvas')!);
const { pipeline } = viewer;
const stage = await CanopyStage.load(pipeline.shared);
pipeline.setWorld(CANOPY_AIR, stage.scenery);

const view = (eye: [number, number, number], at: [number, number, number], fov: number): View => ({ eye: new Vector3(...eye), at: new Vector3(...at), fov });
const views = {
  great: view([40, 70, 1720], [0, 520, 0], 78),
  arrival: view([0, 1800, 4300], [0, 1400, 0], 70),
  hub: view([160, 905, 320], [0, 1120, 0], 80),
  mere: view([260, 4, 640], [-60, 380, -500], 82),
  roof: view([700, 1650, 1250], [0, 1450, 0], 72),
};

const flight = pose({ flight: 1 });
viewer.show({
  views,
  update(time, _dt, _view) {
    const v = { x: 0, y: -500, z: 0, heading: 0, pitch: 0, bank: 0, pose: flight };
    stage.update({ time, open: 0, woken: [0, 0, 0], voyager: v }, viewer.camera);
    stage.voyager.light(viewer.renderer, pipeline.scene);
    return { x: v.x, z: v.z, heading: 0, onWater: false, halfLength: 2.5 };
  },
});
