import { LinearMipmapLinearFilter, type Material, type Mesh, RepeatWrapping, SRGBColorSpace, Texture } from 'three';

/**
 * The pictures of a world, in the order a visitor needs them. A texture is handed out at once and filled when its file
 * has come, so materials are built, and their shaders with them, while the line is still busy. The files of the great
 * view are fetched first; what is `late` waits until that view has been shown.
 */
export interface Arrival {
  /** Turned over on the way in, as a panorama is. */
  flipY?: boolean;
  srgb?: boolean;
  /** Goes round and round, or tiles. */
  repeat?: 'across' | 'both';
  anisotropy?: number;
  /** Not needed for the great view. */
  late?: boolean;
  /** What stands in for it until it comes, 0 to 255. */
  blank?: number;
}

type Take = (texture: Texture) => void;
let take: Take = () => {};
let first: Promise<unknown>[] = [];
let late: (() => Promise<unknown>)[] | null = [];

async function fill(texture: Texture, url: string, flipY: boolean, to: Take): Promise<Texture> {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${answer.status} for ${url}`);
  // Decoded off the page's own thread, and as stored.
  const image = await createImageBitmap(await answer.blob(), { imageOrientation: flipY ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  texture.dispose();
  texture.image = image;
  texture.needsUpdate = true;
  to(texture);
  return texture;
}

/** A texture that fills when its file has come, and the moment it has. It goes to whoever takes them as it is asked for, or `to` another. */
export function arrive(url: string, o: Arrival = {}, to = take): { texture: Texture; come: Promise<Texture> } {
  const texture = new Texture();
  texture.flipY = false;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = o.anisotropy ?? 1;
  if (o.repeat) texture.wrapS = RepeatWrapping;
  if (o.repeat === 'both') texture.wrapT = RepeatWrapping;
  if (o.srgb) texture.colorSpace = SRGBColorSpace;
  if (o.blank !== undefined) {
    const one = new OffscreenCanvas(1, 1);
    const pen = one.getContext('2d')!;
    pen.fillStyle = `rgb(${o.blank} ${o.blank} ${o.blank})`;
    pen.fillRect(0, 0, 1, 1);
    texture.image = one;
    texture.needsUpdate = true;
  }
  const start = () => fill(texture, url, o.flipY ?? false, to);
  if (o.late && late) return { texture, come: new Promise((resolve, reject) => late!.push(() => start().then(resolve, reject))) };
  const come = start();
  first.push(come);
  return { texture, come };
}

/** Who puts a texture on the card the moment it has come, rather than all of them in one frame: the world being built. */
export function onArrival(to: Take): Take {
  return (take = to);
}

/** When all that the great view needs has come. */
export async function greatView() {
  while (first.length) {
    const now = first;
    first = [];
    await Promise.all(now);
  }
}

const plain = new Map<Mesh, Material>();
/** Draws a thing with a plainer material until the great view has been shown: for one whose own takes long to build. */
export function plainFirst(thing: Mesh, material: Material) {
  plain.set(thing, material);
}
/** All those things with their own materials; `wear(true)` puts the plainer ones on, `wear(false)` takes them off. */
export function plainThings(): (wear: boolean) => void {
  const things = [...plain].map(([thing, material]) => ({ thing, material, own: thing.material }));
  plain.clear();
  return (wear) => things.forEach((t) => (t.thing.material = wear ? t.material : t.own));
}

let rest: Promise<void> | null = null;
/** The great view has been shown: fetch the rest, one after another. */
export function theRest(): Promise<void> {
  const starts = late ?? [];
  late = null;
  return (rest ??= (async () => {
    for (const start of starts) await start();
  })());
}
