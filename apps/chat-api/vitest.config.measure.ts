import { defineConfig } from 'vitest/config';

// Medições feitas à mão, fora das suítes de teste (`pnpm measure:latency`).
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/measure/*.ts'],
    testTimeout: 300_000,
    hookTimeout: 120_000,
    globalSetup: ['./test/support/global-setup.ts'],
    setupFiles: ['./test/support/test-env.ts'],
  },
});
