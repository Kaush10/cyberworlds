/** Fetches and decodes the painted cards off the main thread: decoding them there would freeze the page. */
export interface Decoded {
  url: string;
  image?: ImageBitmap;
  error?: string;
}

const scope = self as unknown as { onmessage: (event: MessageEvent<string>) => void; postMessage(message: Decoded, transfer?: Transferable[]): void };

scope.onmessage = async ({ data: url }) => {
  try {
    const response = await fetch(url, { priority: 'low' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    // Exact texels: the edge distance must not be premultiplied, nor the colour converted.
    const image = await createImageBitmap(await response.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    scope.postMessage({ url, image }, [image]);
  } catch (error) {
    scope.postMessage({ url, error: String(error) });
  }
};
