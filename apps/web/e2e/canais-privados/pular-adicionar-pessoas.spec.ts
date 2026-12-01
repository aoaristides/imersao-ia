import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../canais-publicos/fixtures";
import { memberIdsOfChannelNamed } from "../support/database";
import { startPrivateChannelThroughDialog } from "./criar-privado-pela-tela";

const WAYS_TO_SKIP: { name: string; close: (page: Page, step: Locator) => Promise<void> }[] = [
  { name: "o botão Pular", close: (_page, step) => step.getByRole("button", { name: "Pular" }).click() },
  { name: "a tecla Esc", close: (page) => page.keyboard.press("Escape") },
  { name: "o X", close: (_page, step) => step.getByRole("button", { name: "Fechar" }).click() },
];

for (const way of WAYS_TO_SKIP) {
  test(`fechar o passo com ${way.name} abre o Canal privado só com quem o criou`, async ({
    loggedInPage: page,
    person,
    typedName,
  }) => {
    const step = await startPrivateChannelThroughDialog(page, typedName.typed, typedName.normalized);

    await way.close(page, step);

    await expect(step).toBeHidden();
    await expect(page).toHaveURL(/\/conversas\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("textbox", { name: `Mensagem para #${typedName.normalized}` })).toBeFocused();
    expect(await memberIdsOfChannelNamed(typedName.normalized)).toEqual([person.id]);
  });
}
