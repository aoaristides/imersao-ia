import { expect, test } from "../fixtures";

test.use({ viewport: { width: 767, height: 900 } });

test("na Home vazia, o botão Abrir navegação aparece e abre a gaveta", async ({ loggedInPage: page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Nenhuma conversa ainda" })).toBeVisible();
  await page.getByRole("button", { name: "Abrir navegação" }).click();

  await expect(page.getByRole("dialog", { name: "Navegação" })).toBeVisible();
});
