import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";

test("o diálogo Criar canal, com o erro no nome, não tem violações de acessibilidade", async ({
  loggedInPage: page,
  publicChannel: channel,
}) => {
  await page.getByRole("button", { name: "Adicionar canal" }).click();
  const dialog = page.getByRole("dialog", { name: "Criar canal" });
  await dialog.getByLabel("Nome").fill(channel.name);
  await dialog.getByRole("button", { name: "Criar canal" }).click();
  await expect(dialog.getByText(`Já existe um canal chamado #${channel.name}.`)).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();

  expect(results.violations).toEqual([]);
});
