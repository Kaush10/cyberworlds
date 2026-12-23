// Loads TypeScript modules of the repo in Node through Vite, for the feel reports.
import { createServer } from 'vite';

export async function withModules(paths, run) {
  const server = await createServer({ logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' });
  try {
    const mods = await Promise.all(paths.map((p) => server.ssrLoadModule(p)));
    return await run(...mods);
  } finally {
    await server.close();
  }
}
