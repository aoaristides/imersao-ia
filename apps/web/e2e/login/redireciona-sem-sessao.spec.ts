import { expect, test } from "../fixtures";

test("leva a /entrar quem abre uma tela logada sem Sessão", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL(/\/entrar$/);
  await expect(page.getByRole("heading", { name: "Entrar no Full Cycle" })).toBeVisible();
});
