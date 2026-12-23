// The few Node APIs the fit tools use. The project carries no Node typings, and these tools run only under Node.
declare module 'node:fs' {
  export function readFileSync(path: string): Uint8Array;
  export function readFileSync(path: string, encoding: 'utf8'): string;
}
declare module 'node:module' {
  export function createRequire(from: string): { resolve(id: string): string };
}
declare module 'node:path' {
  const path: { dirname(p: string): string; join(...p: string[]): string; resolve(...p: string[]): string };
  export default path;
}
interface ImportMeta {
  readonly dirname: string;
}
