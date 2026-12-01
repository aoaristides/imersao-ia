import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3000",
    trace: "on-first-retry",
    // As horas esperadas nos testes não dependem do fuso do contêiner: é o fuso padrão da web.
    timezoneId: "America/Sao_Paulo",
  },
  // Só o Chromium, em modo headless (o padrão do Playwright).
  projects: [
    {
      name: "chromium",
      testIgnore: /canais-publicos\//,
      use: { ...devices["Desktop Chrome"], headless: true },
    },
    // Criar um Canal público pela tela inclui todas as Pessoas do banco, e por isso quebraria os
    // testes que contam com uma Pessoa fora de qualquer Canal. Estes rodam depois do projeto
    // principal, sem paralelismo dentro do arquivo, e cada teste apaga no fim os Canais que criou.
    {
      name: "canais-publicos",
      testMatch: /canais-publicos\/.*\.spec\.ts/,
      dependencies: ["chromium"],
      fullyParallel: false,
      use: { ...devices["Desktop Chrome"], headless: true },
    },
  ],
});
