// The few Node APIs the tests use. The project carries no Node typings, and tests run only under Node.
declare module 'node:fs' {
  export function readFileSync(path: string): Uint8Array;
  export function readFileSync(path: string, encoding: 'utf8'): string;
}
