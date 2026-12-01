import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "../fixtures";

test("a Conversa com o aviso de digitando não tem violações de acessibilidade", async ({
  loggedInPage: page,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  gotoConnected,
}) => {
  const otherPage = await signInInNewContext(secondPerson);
  await gotoConnected(page, `/conversas/${channel.id}`);
  await gotoConnected(otherPage, `/conversas/${channel.id}`);
  const composer = otherPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` });
  // O primeiro aviso pode sair antes de a aba da outra página entrar na sala: escreve até ele chegar.
  await expect(async () => {
    await composer.fill("");
    await composer.fill("Escrevendo");
    await expect(page.getByText("Bruno Lima está digitando…")).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });

  const results = await new AxeBuilder({ page }).analyze();

  expect(results.violations).toEqual([]);
});
