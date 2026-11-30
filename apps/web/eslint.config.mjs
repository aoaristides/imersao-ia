import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // O ambiente é lido só pelo módulo de configuração (LLD, "Configuração").
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-properties": [
        "error",
        {
          object: "process",
          property: "env",
          message: "Leia a configuração de `src/app/config/env.ts`.",
        },
      ],
    },
  },
  {
    files: ["src/app/config/**/*.ts"],
    rules: { "no-restricted-properties": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Relatórios e resultados do Playwright.
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
