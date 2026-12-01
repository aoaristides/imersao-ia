import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "../fixtures";

test("a Conversa com a faixa de conexão na tela não tem violações de acessibilidade", async ({
  loggedInPage: page,
  publicChannel: channel,
  gotoConnected,
}) => {
  await gotoConnected(page, `/conversas/${channel.id}`);
  await page.context().setOffline(true);
  await expect(page.getByText("Sem conexão em tempo real. Reconectando…")).toBeVisible({
    timeout: 5_000,
  });

  const results = await new AxeBuilder({ page }).analyze();

  expect(results.violations).toEqual([]);
});
