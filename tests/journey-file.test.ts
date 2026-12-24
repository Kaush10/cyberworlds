import { expect, test } from 'vitest';
import { JourneyFile } from '../src/journey/file';
import { WORLDS } from '../src/journey/worlds';

const save = (act: string, journey: number) => ({ act, beats: [], latches: [], journey });

test('awakening opens the next gate, departure changes the destination and replay preserves the Codex', () => {
  const journey = new JourneyFile(WORLDS, null);
  expect(journey.standing(1)).toBe('sealed');
  journey.keep(0, save('after', 1));
  expect(journey.standing(1)).toBe('open');
  expect(journey.next).toBe(0);
  journey.keep(0, save('departed', 2));
  expect(journey.next).toBe(1);
  journey.keep(0, save('start', 3));
  const restored = new JourneyFile(WORLDS, JSON.stringify({ [WORLDS[0]!.id]: journey.of(0) }));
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
