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
  await otherPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` }).fill("Escrevendo");
  await expect(page.getByText("Bruno Lima está digitando…")).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();

  expect(results.violations).toEqual([]);
});
