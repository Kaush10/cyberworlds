import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/cyberworlds/',
  // Several tests fly whole journeys at 120 steps a second, which takes a slow CI runner a while.
  test: { testTimeout: 60_000 },
  build: { target: 'es2022', chunkSizeWarningLimit: 900, license: { fileName: 'licenses.md' } },
});
