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

test('an older save keeps its gates and story when the two discoveries are added, reloaded and replayed', () => {
  const legacy = { ...save('after', 42), beats: ['crown'], latches: ['bell'] };
  let text = JSON.stringify({ [WORLDS[0]!.id]: legacy });
  vi.stubGlobal('localStorage', {
    getItem: () => text,
    setItem: (_: string, value: string) => { text = value; },
  });
  const file = new JourneyFile(WORLDS);
  expect(file.of(0)).toEqual(legacy);
  file.keep(0, { ...legacy, ringRun: true });
  const again = new JourneyFile(WORLDS);
  expect(again.of(0)).toEqual({ ...legacy, ringRun: true });
  again.keep(0, { ...legacy, inscription: true });
  again.keep(0, save('arrival', 56));
  const replay = new JourneyFile(WORLDS);
  expect(replay.of(0)).toEqual({ ...save('arrival', 56), awakened: true, inscription: true, ringRun: true });
  expect(replay.standing(1)).toBe('open');
});
