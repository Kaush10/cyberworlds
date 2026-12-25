import { expect, it } from 'vitest';
import { ACTIONS, actionOf, defaultKeys, isFree, keyName, parseKeys, rebind } from '../src/input/keys';
import { parseSettings } from '../src/journey/settings';

it('begins on the keys everyone knows', () => {
  const keys = defaultKeys();
  const does = (code: string) => actionOf(keys, code);
  expect(['KeyW', 'ArrowUp', 'KeyS', 'KeyA', 'KeyD'].map(does)).toEqual(['ahead', 'ahead', 'back', 'left', 'right']);
  expect(['Space', 'ShiftLeft', 'KeyE'].map(does)).toEqual(['rise', 'sink', 'signal']);
  expect(['KeyM', 'Tab', 'KeyP', 'KeyH', 'Slash', 'KeyV'].map(does)).toEqual(['map', 'map', 'photo', 'legend', 'legend', 'mute']);
  expect(does('KeyZ')).toBeUndefined();
  expect(does('')).toBeUndefined();
});

it('gives a key to one action only: taken from another, the two change places', () => {
  const keys = rebind(defaultKeys(), 'rise', 0, 'KeyE');
  expect(actionOf(keys, 'KeyE')).toBe('rise');
  expect(actionOf(keys, 'Space')).toBe('signal');
  expect(keys.signal).toEqual(['Space', 'Enter']);
});

it('leaves the bindings it was given as they were, and can empty a slot', () => {
  const before = defaultKeys();
  const after = rebind(before, 'map', 1, '');
  expect(after.map).toEqual(['KeyM', '']);
  expect(before.map).toEqual(['KeyM', 'Tab']);
});

it('never lets go of Escape or takes a key of the browser', () => {
  expect(['Escape', 'ControlLeft', 'AltLeft', 'MetaRight', 'F5', ''].map(isFree)).toEqual([false, false, false, false, false, false]);
  expect(['KeyQ', 'Digit1', 'ShiftLeft', 'Tab'].map(isFree)).toEqual([true, true, true, true]);
});

it('prints on a key what is on it', () => {
  expect(['KeyW', 'Digit4', 'Numpad8', 'ArrowLeft', 'Slash'].map(keyName)).toEqual(['W', '4', 'Num 8', '←', '?']);
});

it('keeps what the player chose from one visit to the next', () => {
  const chosen = { ...parseSettings(null), master: 0.3, ambience: 0, muted: true, quality: 'Low' as const, freeLook: true, legend: false, keys: rebind(defaultKeys(), 'signal', 0, 'KeyF') };
  expect(parseSettings(JSON.stringify(chosen))).toEqual(chosen);
});

it('begins from the defaults where what was kept cannot be used', () => {
  const fresh = parseSettings(null);
  expect(fresh).toMatchObject({ master: 0.8, ambience: 0.8, effects: 0.8, muted: false, quality: 'Auto', legend: true });
  for (const text of ['', '{"master":', 'null', '7', '{"master":4,"effects":"loud","quality":"Best","keys":{"rise":"Space","map":[1,2]}}']) expect(parseSettings(text), text).toEqual(fresh);
});

it('keeps a valid picture preference from before the combined settings file', () => {
  expect(parseSettings(null, 'Medium').quality).toBe('Medium');
  expect(parseSettings('{"quality":"Ultra","muted":true}', 'High')).toMatchObject({ quality: 'High', muted: true });
  expect(parseSettings('{"quality":"Auto"}', 'Low').quality).toBe('Auto');
  expect(parseSettings(null, 'Ultra').quality).toBe('Auto');
});

it('keeps the last key when clearing a slot or borrowing a key for a spare', () => {
  const keys = defaultKeys();
  expect(rebind(keys, 'rise', 0, '').rise).toEqual(['Space', '']);
  expect(rebind(keys, 'mute', 1, 'Space')).toEqual(keys);
});

it('gives an action that is new since the keys were kept its own keys', () => {
  const kept: Record<string, unknown> = { ...defaultKeys(), rise: ['KeyR', ''] };
  delete kept.mute;
  expect(parseKeys(kept)).toMatchObject({ rise: ['KeyR', ''], mute: ['KeyV', ''] });
  expect(Object.keys(parseKeys(kept))).toHaveLength(ACTIONS.length);
});
