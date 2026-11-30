import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    exclude: ['**/node_modules/**', '**/dist/**'],
    // Cria o chat_test se faltar e roda as migrações, uma vez antes da suíte.
    globalSetup: ['./test/support/global-setup.ts'],
    // Aponta DATABASE_URL para o chat_test antes de a aplicação ser importada.
    setupFiles: ['./test/support/test-env.ts'],
  },
});
