import { expect, type Page } from "@playwright/test";

/** Cria um Canal público pelo diálogo "Criar canal" e espera cair na Conversa dele. */
export async function createChannelThroughDialog(page: Page, typedName: string): Promise<void> {
  await page.getByRole("button", { name: "Adicionar canal" }).click();
  const dialog = page.getByRole("dialog", { name: "Criar canal" });
  await dialog.getByLabel("Nome").fill(typedName);
  await dialog.getByRole("button", { name: "Criar canal" }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/conversas\/[0-9a-f-]{36}$/);
}
