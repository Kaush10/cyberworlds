import { REALMS } from '../realms/registry';
import { buildLandTiles } from './land-mesh';

/** Triangulates a realm's landscape off the main thread. Receives the realm id, answers with its LandTiles. */
self.onmessage = ({ data: id }: MessageEvent<string>) => {
  const realm = REALMS.find((r) => r.world?.id === id)!.world!;
  const land = buildLandTiles({ ground: realm.ground, paint: realm.paint });
  postMessage(land, { transfer: [land.positions.buffer, land.normals.buffer, land.paint.buffer, land.index.buffer, land.tiles.buffer] });
};
