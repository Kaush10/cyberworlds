import { type Bindings, parseKeys } from '../input/keys';
import { read, write } from './file';

const KEY = 'cyberworlds.settings';
export const QUALITIES = ['Auto', 'High', 'Medium', 'Low'] as const;
export type Quality = (typeof QUALITIES)[number];
export const VOLUMES = ['master', 'ambience', 'effects'] as const;

/** What the player has chosen, kept between visits. */
export interface Settings {
  /** 0 .. 1 each. */
  master: number;
  ambience: number;
  effects: number;
  muted: boolean;
  quality: Quality;
  /** The mouse turns the eye by itself, and is held by the page; otherwise it is dragged. */
  freeLook: boolean;
  /** The list of controls stands open on screen. */
  legend: boolean;
  keys: Bindings;
}

export function parseSettings(text: string | null, oldQuality: string | null = null): Settings {
  let raw: Partial<Record<keyof Settings, unknown>> = {};
  try {
    raw = Object(JSON.parse(text ?? '{}'));
  } catch { /* What was kept cannot be read: begin from the defaults. */ }
  const share = (v: unknown, or: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : or);
  return {
    master: share(raw.master, 0.8),
    ambience: share(raw.ambience, 0.8),
    effects: share(raw.effects, 0.8),
    muted: raw.muted === true,
    quality: QUALITIES.find((q) => q === raw.quality) ?? QUALITIES.find((q) => q === oldQuality) ?? 'Auto',
    freeLook: raw.freeLook === true,
    legend: raw.legend !== false,
    keys: parseKeys(raw.keys),
  };
}

export const loadSettings = (): Settings => parseSettings(read(KEY), read('cyberworlds.quality'));
export const saveSettings = (settings: Settings): void => write(KEY, JSON.stringify(settings));
