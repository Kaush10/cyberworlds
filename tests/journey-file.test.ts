import { afterEach, expect, test, vi } from 'vitest';
import { JourneyFile } from '../src/journey/file';
import { WORLDS } from '../src/journey/worlds';

const save = (act: string, journey: number) => ({ act, beats: [], latches: [], journey });

afterEach(() => { vi.unstubAllGlobals(); });

test('awakening opens the next gate, departure changes the destination and replay preserves the world memory', () => {
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  const journey = new JourneyFile(WORLDS);
  expect(journey.standing(1)).toBe('sealed');
  journey.keep(0, save('after', 1));
  expect(journey.standing(1)).toBe('open');
  expect(journey.next).toBe(0);
  journey.keep(0, save('departed', 2));
  expect(journey.next).toBe(1);
  journey.keep(0, save('start', 3));
  const restored = new JourneyFile(WORLDS);
  expect(restored.next).toBe(0);
  expect(restored.standing(0)).toBe('told');
  expect(restored.standing(1)).toBe('open');
  expect(restored.standing(2)).toBe('sealed');
});

test('an interrupted save starts at the harbour with the later gates sealed', () => {
  const journey = new JourneyFile(WORLDS, '{"glass-meridian":');
  expect(journey.next).toBe(0);
  expect(journey.standing(0)).toBe('open');
  expect(journey.standing(1)).toBe('sealed');
});

test('a save from before the game was made simpler keeps its gates and its story, and loses only what is no longer there', () => {
  const kept = { ...save('after', 42), beats: ['crown'], latches: ['bell'] };
  const journey = new JourneyFile(WORLDS, JSON.stringify({ [WORLDS[0]!.id]: { ...kept, ringRun: true, inscription: true } }));
  expect(journey.of(0)).toEqual(kept);
  expect(journey.standing(1)).toBe('open');
});
