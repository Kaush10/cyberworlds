/** The one thing these tests need of Node beyond reading files: the world's file is packed. */
declare module 'node:zlib' {
  export function gunzipSync(data: Uint8Array): Uint8Array;
}
