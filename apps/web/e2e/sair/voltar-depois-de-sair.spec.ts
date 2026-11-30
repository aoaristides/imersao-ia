import { expect, test } from "../fixtures";

test("voltar pelo histórico depois de sair não mostra a Home, e as telas logadas saem com no-store", async ({
  loggedInPage: page,
  person,
}) => {
  const response = await page.goto("/");
  expect(response?.headers()["cache-control"]).toContain("no-store");
  await page.getByRole("button", { name: `Menu de ${person.name}` }).click();
  await page.getByRole("menuitem", { name: "Sair do Full Cycle" }).click();
  await expect(page).toHaveURL(/\/entrar$/);

  await page.goBack();

  await expect(page).toHaveURL(/\/entrar/);
  await expect(page.getByRole("heading", { name: "Entrar no Full Cycle" })).toBeVisible();
  await expect(page.getByRole("img", { name: person.name })).toHaveCount(0);
});
