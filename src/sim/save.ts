import type { RealmId } from '../realms/types';
import type { Progress } from './world';

export type Quality = 'auto' | 'high' | 'medium' | 'low';
export const QUALITIES: readonly Quality[] = ['auto', 'high', 'medium', 'low'];

export interface Settings {
  quality: Quality;
  volume: number;
}

export interface Save {
  version: 1;
  realm: RealmId;
  progress: Progress;
  craft: { x: number; y: number; z: number; yaw: number };
  settings: Settings;
}

export const DEFAULT_SETTINGS: Settings = { quality: 'auto', volume: 0.8 };

const KEY = 'cyberworlds.save';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Storage is outside our control, so anything malformed is treated as no save at all. */
export function parseSave(text: string | null): Save | null {
  if (text === null) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(raw) || raw.version !== 1 || typeof raw.realm !== 'string') return null;
  const { progress, craft, settings } = raw;
  if (!isRecord(progress) || !Array.isArray(progress.relays) || !isRecord(craft) || !isRecord(settings)) return null;
  if (![craft.x, craft.y, craft.z, craft.yaw].every(isNumber)) return null;
  const relays = progress.relays.map((r: unknown) => ({
    awake: isRecord(r) && r.awake === true,
    conduits: isRecord(r) && Array.isArray(r.conduits) ? r.conduits.map((c: unknown) => c === true) : [],
  }));
  return {
    version: 1,
    realm: raw.realm as RealmId,
    progress: { relays, crossed: progress.crossed === true },
    craft: craft as Save['craft'],
    settings: {
      quality: QUALITIES.find((q) => q === settings.quality) ?? DEFAULT_SETTINGS.quality,
      volume: isNumber(settings.volume) ? Math.min(1, Math.max(0, settings.volume)) : DEFAULT_SETTINGS.volume,
    },
  };
}

export type SaveSlot = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const readSave = (slot: SaveSlot): Save | null => parseSave(slot.getItem(KEY));
/** A full or revoked slot costs the player this save, never the frame that tried to write it. */
export function writeSave(slot: SaveSlot, save: Save): void {
  try {
    slot.setItem(KEY, JSON.stringify(save));
  } catch {}
}
export const clearSave = (slot: SaveSlot): void => slot.removeItem(KEY);
