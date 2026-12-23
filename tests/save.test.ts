import { describe, expect, it } from 'vitest';
import { glassMeridian } from '../src/realms/glass-meridian';
import { Game } from '../src/sim/game';
import { clearSave, parseSave, readSave, writeSave, type Save } from '../src/sim/save';

const save: Save = {
  version: 1,
  realm: 'glass-meridian',
  progress: { relays: [{ awake: true, conduits: [] }, { awake: false, conduits: [true, false, true] }], crossed: false },
  craft: { x: 12, y: 3, z: -40, yaw: 1.2 },
  settings: { quality: 'medium', volume: 0.4 },
};

const slot = () => {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
};

describe('save slot', () => {
  it('round-trips a journey and forgets it when cleared', () => {
    const s = slot();
    expect(readSave(s)).toBeNull();
    writeSave(s, save);
    expect(readSave(s)).toEqual(save);
    clearSave(s);
    expect(readSave(s)).toBeNull();
  });

  it.each(['', '{', 'null', '[]', '{"version":2}', '{"version":1,"realm":"glass-meridian"}', JSON.stringify({ ...save, craft: { x: 'a' } })])(
    'treats a damaged save as a fresh journey: %s',
    (text) => expect(parseSave(text)).toBeNull(),
  );

  it('keeps the game running when the slot is full', () => {
    const full = { ...slot(), setItem: () => { throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); } };
    expect(() => writeSave(full, save)).not.toThrow();
  });

  it('puts a skiff saved outside the realm back at its harbour, keeping what was woken', () => {
    const edited = parseSave(JSON.stringify({ ...save, craft: { x: 1e300, y: 0, z: 0, yaw: 0 } }))!;
    const game = new Game(glassMeridian, edited);
    expect(game.craft).toMatchObject({ x: glassMeridian.spawn.x, z: glassMeridian.spawn.z });
    expect(game.world.relays[0]!.phase).toBe('awake');
  });

  it('repairs settings it does not recognise without losing the journey', () => {
    const parsed = parseSave(JSON.stringify({ ...save, settings: { quality: 'ultra', volume: 9 } }));
    expect(parsed?.progress).toEqual(save.progress);
    expect(parsed?.settings).toEqual({ quality: 'auto', volume: 1 });
  });
});
