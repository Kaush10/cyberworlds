import { expect, it } from 'vitest';
import { LAMPLIGHT } from '../src/render/lamplight';
import { PATH, WET_FLOOR } from '../src/render/matter';
import { AIR } from '../src/render/optics';

const sources = import.meta.glob<string>(['../src/render/**/*.ts', '../src/voyager/*.ts', '../src/worlds/meridian/people-matter.ts'], { query: '?raw', import: 'default', eager: true });

const NAME = /(?<![\w.])[A-Za-z_][\w.]*(\[[^\]]*\])?!?/g;
const names = (edge: string): string[] => edge.match(NAME) ?? [];

/** Whether an edge pair falls, worked out with every name standing for the same small length. Pairs that share no name cannot be judged. */
function falls(from: string, to: string): boolean {
  const comparable = names(from).length + names(to).length === 0 || names(from).some((name) => names(to).includes(name));
  const value = (edge: string) => Number(new Function(`return ${edge.replace(NAME, '0.001')}`)());
  return comparable && value(from) >= value(to);
}

it('never hands a shader a smoothstep with falling edges, which GLSL leaves undefined and a phone may draw as anything', () => {
  const falling = Object.entries(sources).flatMap(([file, source]) =>
    [...source.matchAll(/smoothstep\(([^,()]+),([^,()]+),/g)].filter(([, from, to]) => falls(from!, to!)).map(([call]) => `${file}: ${call}`),
  );
  expect(Object.keys(sources).length).toBeGreaterThan(20);
  expect(falling).toEqual([]);
});

/** The first argument of each pow() in a source, brackets and all. */
function powered(source: string): string[] {
  return [...source.matchAll(/(?<![\w.])pow\(/g)].map(({ index }) => {
    let depth = 0;
    let i = index + 4;
    const from = i;
    for (; depth > 0 || source[i] !== ','; i++) depth += '(['.includes(source[i]!) ? 1 : ')]'.includes(source[i]!) ? -1 : 0;
    return source.slice(from, i);
  });
}

it('never raises to a power what rounding can bring under zero: that is no number, and one such pixel blackens whatever mirrors it', () => {
  const all = import.meta.glob<string>('../src/**/*.ts', { query: '?raw', import: 'default', eager: true });
  const risky = (base: string) => /^1\.0 - (max|abs|dot)\(/.test(base) || /^0\.5 \+ 0\.5 \* /.test(base) || /^1\.0 \+ \w+\.[xyz]$/.test(base);
  const found = Object.entries(all).flatMap(([file, source]) => powered(source).filter(risky).map((base) => `${file}: pow(${base}`));
  expect(found).toEqual([]);
});

it('never declares again, in a shader that takes the shared air, a uniform the air already has: that shader would not compile, and only the world it belongs to would show it', () => {
  const all = import.meta.glob<string>('../src/**/*.ts', { query: '?raw', import: 'default', eager: true });
  const uniforms = (source: string) => [...source.matchAll(/uniform\s+(?:highp\s+|mediump\s+)?\w+\s+(\w+)/g)].map(([, name]) => name!);
  const air = new Set(uniforms(all['../src/render/optics.ts']!));
  const shaders = (source: string) => [...source.matchAll(/`((?:[^`\\]|\\.)*)`/g)].map(([, text]) => text!).filter((text) => /\$\{(AIR|REALM)\}/.test(text));
  const again = Object.entries(all).flatMap(([file, source]) => shaders(source).flatMap((text) => uniforms(text).filter((name) => air.has(name)).map((name) => `${file}: ${name}`)));
  expect(air.size).toBeGreaterThan(20);
  expect(again).toEqual([]);
});

it('the pieces that shaders are put together from never declare the same name twice', () => {
  const declared = [AIR, PATH, LAMPLIGHT, WET_FLOOR].flatMap((piece) => [...piece.matchAll(/^(?:uniform|varying)\s+\w+\s+([^;]+);/gm)].flatMap(([, list]) => list!.split(',').map((name) => name.trim().replace(/\[.*/, ''))));
  expect(declared.length).toBeGreaterThan(30);
  expect(declared.filter((name, i) => declared.indexOf(name) !== i)).toEqual([]);
});
