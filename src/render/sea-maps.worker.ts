import { realmEntry } from '../realms/registry';
import type { RealmId } from '../realms/types';
import { bakeSeaMaps } from './waves';

/** Bakes a realm's sea maps off the main thread: the realm's ground is slow, and the page is busy compiling meanwhile. */
const scope = self as unknown as { onmessage: (event: MessageEvent<RealmId>) => void; postMessage(message: unknown, transfer: Transferable[]): void };

scope.onmessage = ({ data: id }) => {
  const realm = realmEntry(id).world!;
  const { far, near } = bakeSeaMaps(realm.sea, realm.ground);
  scope.postMessage({ far, near }, [far.data.buffer, far.half.buffer, near.data.buffer, near.half.buffer]);
};
