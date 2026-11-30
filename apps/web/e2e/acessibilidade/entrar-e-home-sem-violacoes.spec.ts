import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "../fixtures";

test("a tela Entrar não tem violações de acessibilidade", async ({ page }) => {
  await page.goto("/entrar");
  await expect(page.getByRole("heading", { name: "Entrar no Full Cycle" })).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();

  expect(results.violations).toEqual([]);
});

test("a tela Entrar com erro de validação não tem violações de acessibilidade", async ({
  page,
}) => {
  await page.goto("/entrar");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Informe sua senha.")).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();

  expect(results.violations).toEqual([]);
});

test("a Home não tem violações de acessibilidade", async ({ loggedInPage }) => {
  await expect(loggedInPage.getByRole("heading", { name: "Nenhuma conversa ainda" })).toBeVisible();

  const results = await new AxeBuilder({ page: loggedInPage }).analyze();

  expect(results.violations).toEqual([]);
});
