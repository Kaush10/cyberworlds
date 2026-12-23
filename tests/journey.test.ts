import { describe, expect, it } from 'vitest';
import { judge, type Verdict } from './felt';
import { PERSONAS, record, type Persona } from './journey';

/**
 * Whole journeys through the Glass Meridian, flown the way people fly them, judged on what a player would feel. Each
 * limit sits well clear of today's flight and well inside the faults it guards against.
 */
const FELT: Verdict = {
  // A shot handed back to someone steering hard, on top of their own turn, peaks a little under 4 rad/s.
  gazeRate: 4.5,
  gazeAccel: 60,
  zoomRate: 40,
  horizonRate: 45,
  offScreen: 0.25,
  craftJerk: 1600,
  // Striking stone is a firm shove that starts from nothing, never a one-frame stop.
  strikeJerk: 8000,
};

function fly(persona: Persona, hz: number): void {
  const flight = record(persona, hz);
  expect(flight.finished, `${persona.name} reached ${flight.legs.at(-1)!.label}`).toBe(true);
  const felt = judge(flight.frames);
  for (const key of Object.keys(FELT) as (keyof Verdict)[]) expect(felt[key], key).toBeLessThan(FELT[key]);
}

describe('the whole Glass Meridian, title to sailing on past the gate', () => {
  it.each(PERSONAS.map((p) => [p.name, p] as const))('flies true for a %s pilot', (_name, persona) => fly(persona, 60), 60_000);

  it('flies as true on a 144 Hz display', () => fly(PERSONAS[0]!, 144), 60_000);
});
