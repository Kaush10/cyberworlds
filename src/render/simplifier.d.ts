/** The one part of three's copy of meshoptimizer that its types leave out. */
declare module 'three/addons/libs/meshopt_simplifier.module.js' {
  export const MeshoptSimplifier: {
    ready: Promise<void>;
    /** The new index, and the error it came to. Under 'ErrorAbsolute' `error` is a length in the units of `points`. */
    simplify(index: Uint32Array, points: Float32Array, stride: number, count: number, error: number, flags?: ('LockBorder' | 'ErrorAbsolute' | 'Prune')[]): [Uint32Array<ArrayBuffer>, number];
  };
}
