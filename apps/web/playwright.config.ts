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
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], headless: true } }],
});
