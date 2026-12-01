import { expect, test } from "../canais-publicos/fixtures";
import { memberIdsOfChannelNamed } from "../support/database";

test("cria o Canal privado pelo Switch e cai nele", async ({ loggedInPage: page, person, typedName }) => {
  await page.getByRole("button", { name: "Adicionar canal" }).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Criar canal" });
  await expect(dialog.getByLabel("Nome")).toBeFocused();
  await page.keyboard.type(typedName.typed);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const privateSwitch = dialog.getByRole("switch", { name: "Tornar privado" });
  await expect(privateSwitch).toBeFocused();
  await expect(privateSwitch).not.toBeChecked();
  await page.keyboard.press("Space");
  await expect(privateSwitch).toBeChecked();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");

  await page.keyboard.press("Enter");
  // O Canal privado passa pelo passo "Adicionar pessoas": o Esc o fecha sem adicionar ninguém.
  await expect(page.getByRole("dialog", { name: `Adicionar pessoas ao #${typedName.normalized}` })).toBeVisible();
  await page.keyboard.press("Escape");

  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/conversas\/[0-9a-f-]{36}$/);
  const header = page.getByRole("heading", { level: 1, name: typedName.normalized });
  await expect(header.locator("svg.lucide-lock")).toBeVisible();
  await expect(header.locator("svg.lucide-hash")).toHaveCount(0);
  const row = page.getByRole("link", { name: typedName.normalized });
  await expect(row.locator("svg.lucide-lock")).toBeVisible();
  await expect(row.locator("svg.lucide-hash")).toHaveCount(0);
  const region = page.getByRole("region", { name: `Mensagens de #${typedName.normalized}` });
  await expect(region.locator("svg.lucide-lock")).toBeVisible();
  expect(await memberIdsOfChannelNamed(typedName.normalized)).toEqual([person.id]);
});
