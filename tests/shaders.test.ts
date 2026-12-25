import { expect, it } from 'vitest';
import { LAMPLIGHT } from '../src/render/lamplight';
import { PATH, WET_FLOOR } from '../src/render/matter';
import { AIR } from '../src/render/optics';

/** Every file that can hold a shader: a world, the shared pictures, the Voyager, the crossing, and the pages that show one thing. */
const sources = import.meta.glob<string>(['../src/**/*.ts', '../proto/**/*.ts'], { query: '?raw', import: 'default', eager: true });

/** The arguments of each call of a function in a source, brackets and all. */
function calls(source: string, name: string): string[][] {
  return [...source.matchAll(new RegExp(`(?<![\\w.]|function )${name}\\(`, 'g'))].map(({ index, 0: call }) => {
    const args = [''];
    for (let i = index + call.length, depth = 1; depth > 0; i++) {
      const c = source[i]!;
      depth += '([{'.includes(c) ? 1 : ')]}'.includes(c) ? -1 : 0;
      if (c === ',' && depth === 1) args.push('');
      else if (depth > 0) args[args.length - 1] += c;
    }
    return args.map((arg) => arg.trim());
  });
}

/** A pixel's width, a length and a distance: whatever a name in a shader stands for, some of these are like it. */
const LIKE = [0.001, 1, 1000];
/** Whether a smoothstep's edges fall whatever their names and calls stand for, as long as it is above nothing. */
function falls(from: string, to: string): boolean {
  const names: string[] = [];
  const known = (name: string) => `at[${names.includes(name) ? names.indexOf(name) : names.push(name) - 1}]`;
  const call = /(?<![\w.])[A-Za-z_][\w.]*\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/, name = /(?<![\w.\]])(?!at\[)[A-Za-z_][\w.]*(?:\[[^\]]*\])?/;
  const pair = [from, to].map((edge) => edge.replace(/\$\{([^}]*)\}/g, '$1').replace(/\.toFixed\(\d\)/g, '').replace(new RegExp(`${call.source}|${name.source}`, 'g'), known));
  const value = new Function('at', `return [${pair}]`) as (at: number[]) => [number, number];
  return Array.from({ length: LIKE.length ** names.length }, (_, n) => value(names.map((_, k) => LIKE[Math.floor(n / LIKE.length ** k) % LIKE.length]!))).every(([a, b]) => a >= b);
}

it('never hands a shader a smoothstep with falling edges, which GLSL leaves undefined and a phone may draw as anything', () => {
  const all = Object.entries(sources).flatMap(([file, source]) => calls(source, 'smoothstep').filter((args) => args.length === 3).map((args) => ({ file, args })));
  expect(new Set(all.map(({ file }) => file.split('/').slice(1, 4).join('/'))).size).toBeGreaterThan(20);
  expect(all.length).toBeGreaterThan(800);
  expect(all.filter(({ args: [from, to] }) => falls(from!, to!)).map(({ file, args }) => `${file}: smoothstep(${args.join(', ')})`)).toEqual([]);
});

it.each([
  ['1.0', '0.62', true],
  ['0.05 + px.y', '0.01', true],
  ['wall + fwidth(th)', 'wall', true],
  ['w', 'w * 0.25', true],
  ['vec2(0.13, 0.25) + px', 'vec2(0.13, 0.25) - px', true],
  ['${(LEVEL + 150).toFixed(1)}', '${(LEVEL - 900).toFixed(1)}', true],
  ['r - px', 'r + px', false],
  ['0.10', 'reach', false],
  ['-0.05', 'mix(0.10, 0.22, age)', false],
  ['uFront - 420.0', 'uFront', false],
])('tells that edges from %s to %s fall: %s', (from, to, fall) => expect(falls(from, to)).toBe(fall));

it('never raises to a power what rounding can bring under zero: that is no number, and one such pixel blackens whatever mirrors it', () => {
  const risky = (base: string) => /^1\.0 - (max|abs|dot)\(/.test(base) || /^0\.5 \+ 0\.5 \* /.test(base) || /^1\.0 \+ \w+\.[xyz]$/.test(base);
  const found = Object.entries(sources).flatMap(([file, source]) => calls(source, 'pow').map(([base]) => base!).filter(risky).map((base) => `${file}: pow(${base}`));
  expect(found).toEqual([]);
});

it('never declares again, in a shader that takes the shared air, a uniform the air already has: that shader would not compile, and only the world it belongs to would show it', () => {
  const uniforms = (source: string) => [...source.matchAll(/uniform\s+(?:highp\s+|mediump\s+)?\w+\s+(\w+)/g)].map(([, name]) => name!);
  const air = new Set(uniforms(sources['../src/render/optics.ts']!));
  const shaders = (source: string) => [...source.matchAll(/`((?:[^`\\]|\\.)*)`/g)].map(([, text]) => text!).filter((text) => /\$\{(AIR|REALM)\}/.test(text));
  const again = Object.entries(sources).flatMap(([file, source]) => shaders(source).flatMap((text) => uniforms(text).filter((name) => air.has(name)).map((name) => `${file}: ${name}`)));
  expect(air.size).toBeGreaterThan(20);
  expect(again).toEqual([]);
});

it('the pieces that shaders are put together from never declare the same name twice', () => {
  const declared = [AIR, PATH, LAMPLIGHT, WET_FLOOR].flatMap((piece) => [...piece.matchAll(/^(?:uniform|varying)\s+\w+\s+([^;]+);/gm)].flatMap(([, list]) => list!.split(',').map((name) => name.trim().replace(/\[.*/, ''))));
  expect(declared.length).toBeGreaterThan(30);
  expect(declared.filter((name, i) => declared.indexOf(name) !== i)).toEqual([]);
});
