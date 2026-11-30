import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "../fixtures";

test.use({ viewport: { width: 767, height: 900 } });

test("a gaveta aberta não tem violações de acessibilidade", async ({
  loggedInPage: page,
  publicChannel: channel,
}) => {
  await page.goto(`/conversas/${channel.id}`);
  await page.getByRole("button", { name: "Abrir navegação" }).click();
  await expect(page.getByRole("dialog", { name: "Navegação" })).toBeVisible();
  await expect(page.getByRole("link", { name: channel.name })).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();

  expect(results.violations).toEqual([]);
});
