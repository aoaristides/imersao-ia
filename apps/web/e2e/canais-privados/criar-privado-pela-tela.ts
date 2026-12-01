import { randomUUID } from "node:crypto";
import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Marca única para os nomes das Pessoas de teste: a busca pela marca acha só elas, e nunca as
 * contas reais do banco de desenvolvimento.
 */
export function uniqueTag(): string {
  return `zq${randomUUID().replaceAll("-", "").slice(0, 10)}`;
}

/**
 * Cria um Canal privado pelo diálogo "Criar canal" e espera o passo "Adicionar pessoas", que devolve.
 * `normalizedName` é o nome que a tela mostra depois de ajustar o texto digitado.
 */
export async function startPrivateChannelThroughDialog(
  page: Page,
  typedName: string,
  normalizedName: string,
): Promise<Locator> {
  await page.getByRole("button", { name: "Adicionar canal" }).click();
  const dialog = page.getByRole("dialog", { name: "Criar canal" });
  await dialog.getByLabel("Nome").fill(typedName);
  await dialog.getByRole("switch", { name: "Tornar privado" }).click();
  await dialog.getByRole("button", { name: "Criar canal" }).click();
  const step = page.getByRole("dialog", { name: `Adicionar pessoas ao #${normalizedName}` });
  await expect(step).toBeVisible();
  return step;
}

/**
 * O id do Canal, lido do endereço da linha dele na barra lateral. Com o diálogo aberto a barra fica
 * escondida da árvore de acessibilidade, por isso `includeHidden`.
 */
export async function channelIdFromSidebar(page: Page, channelName: string): Promise<string> {
  const href = await page
    .getByRole("link", { name: channelName, includeHidden: true })
    .getAttribute("href");
  const id = href?.split("/").pop();
  if (!id) {
    throw new Error(`O Canal ${channelName} não está na barra lateral.`);
  }
  return id;
}

/** A busca do passo "Adicionar pessoas". */
export function searchBox(step: Locator): Locator {
  return step.getByRole("searchbox", { name: "Buscar por nome" });
}

/** A lista de resultados da busca do passo. */
export function results(step: Locator): Locator {
  return step.getByRole("list", { name: "Resultados da busca" });
}

/** A lista das Pessoas escolhidas no passo. */
export function chosen(step: Locator): Locator {
  return step.getByRole("list", { name: "Pessoas escolhidas" });
}
