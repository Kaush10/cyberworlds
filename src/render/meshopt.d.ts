/** The part of three's bundled meshoptimizer simplifier the batches use. */
declare module 'three/addons/libs/meshopt_simplifier.module.js' {
  type Flag = 'LockBorder' | 'Sparse' | 'ErrorAbsolute' | 'Prune' | 'Regularize' | 'Permissive';
  export const MeshoptSimplifier: {
    ready: Promise<void>;
    /** Returns the coarser index list and its worst error, relative to the mesh extent unless 'ErrorAbsolute' is passed. */
    simplify(indices: Uint32Array, positions: Float32Array, stride: number, targetIndexCount: number, targetError: number, flags?: readonly Flag[]): [Uint32Array, number];
    /** As `simplify`, with each attribute's deviation, times its weight, counted into the error. */
    simplifyWithAttributes(
      indices: Uint32Array,
      positions: Float32Array,
      stride: number,
      attributes: Float32Array,
      attributeStride: number,
      weights: number[],
      lock: Uint8Array | null,
      targetIndexCount: number,
      targetError: number,
      flags?: readonly Flag[],
    ): [Uint32Array, number];
  };
}
