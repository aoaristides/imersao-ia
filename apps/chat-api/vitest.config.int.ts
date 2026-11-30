import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.int-spec.ts'],
    exclude: ['**/node_modules/**', '**/dist/**'],
    // Os testes de integração com banco usam o chat_test, migrado como na suíte e2e.
    globalSetup: ['./test/support/global-setup.ts'],
    setupFiles: ['./test/support/test-env.ts'],
  },
});
