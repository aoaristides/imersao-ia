import { expect, test } from "../fixtures";

test("a outra aba do mesmo navegador vai para Entrar na próxima navegação depois de sair", async ({
  loggedInPage: page,
  person,
}) => {
  const otherTab = await page.context().newPage();
  await otherTab.goto("/");
  await page.getByRole("button", { name: `Menu de ${person.name}` }).click();
  await page.getByRole("menuitem", { name: "Sair do Full Cycle" }).click();
  await expect(page).toHaveURL(/\/entrar$/);

  await otherTab.goto("/");

  await expect(otherTab).toHaveURL(/\/entrar/);
});
