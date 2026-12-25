import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/cyberworlds/',
  // Several tests fly whole journeys at 120 steps a second, which takes a slow CI runner a while.
  // The simulation is deterministic, so a slow machine proves nothing. This only catches a hang.
  test: { testTimeout: 900_000, include: ['tests/**/*.test.{ts,mjs}'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
