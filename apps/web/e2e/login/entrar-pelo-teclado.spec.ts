import { expect, test } from "../fixtures";

test("entra só pelo teclado: Tab percorre E-mail, Senha e botão, e Enter envia", async ({
  page,
  person,
}) => {
  await page.goto("/entrar");
  await expect(page.getByLabel("E-mail")).toBeFocused();

  await page.keyboard.type(person.email);
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Senha")).toBeFocused();

  await page.keyboard.type(person.password);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Entrar" })).toBeFocused();

  await page.keyboard.press("Shift+Tab");
  await expect(page.getByLabel("Senha")).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Nenhuma conversa ainda" })).toBeVisible();
});
