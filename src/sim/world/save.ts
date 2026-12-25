import type { WorldId, WorldState } from './types';

/** All that is kept of a world between plays: where its story stands and which organs have latched. */
export interface WorldSave {
  act: string;
  /** A replay keeps the memory and the way onward. */
  awakened?: boolean;
  inscription?: boolean;
  ringRun?: boolean;
  beats: string[];
  latches: string[];
  /** Seconds of journey when it was saved, so a return can tell how long it has been. */
  journey: number;
}

export type SaveFile = Record<WorldId, WorldSave>;

export function capture(state: WorldState, journey: number): WorldSave {
  return {
    act: state.story.act,
    beats: [...state.story.beats].sort(),
    latches: [...state.ears].filter(([, e]) => e.latched).map(([id]) => id).sort(),
    journey,
  };
}

/** Reads a save file from outside; anything malformed is dropped rather than trusted. */
export function parseSave(text: string | null | undefined): SaveFile {
  if (!text) return {};
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return {};
  }
  if (!raw || typeof raw !== 'object') return {};
  const out: SaveFile = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    const v = value as Partial<WorldSave> | null;
    if (!v || typeof v.act !== 'string') continue;
    const strings = (a: unknown): string[] => (Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string') : []);
    out[id] = {
      ...(v.awakened === true && { awakened: true }),
      ...(v.inscription === true && { inscription: true }),
      ...(v.ringRun === true && { ringRun: true }),
      act: v.act, beats: strings(v.beats), latches: strings(v.latches),
      journey: typeof v.journey === 'number' && Number.isFinite(v.journey) ? v.journey : 0,
    };
  }
  return out;
}
