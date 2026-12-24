import { expect, it } from 'vitest';

const sources = import.meta.glob<string>(['../src/render/**/*.ts', '../src/voyager/*.ts'], { query: '?raw', import: 'default', eager: true });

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
