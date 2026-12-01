import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "../fixtures";

test("a Conversa com a pílula de novas mensagens não tem violações de acessibilidade", async ({
  loggedInPage: page,
  person,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  seedMessages,
  gotoConnected,
}) => {
  const start = Date.now() - 24 * 3_600_000;
  await seedMessages(
    channel.id,
    Array.from({ length: 40 }, (_, index) => ({
      authorId: person.id,
      body: `mensagem ${index + 1}`,
      at: new Date(start + index * 60_000),
    })),
  );
  const otherPage = await signInInNewContext(secondPerson);
  await gotoConnected(page, `/conversas/${channel.id}`);
  await gotoConnected(otherPage, `/conversas/${channel.id}`);
  const region = page.getByRole("region", { name: `Mensagens de #${channel.name}` });
  await expect(region.getByText("mensagem 40", { exact: true })).toBeInViewport();
  await region.evaluate(async (element) => {
    element.scrollTop = element.scrollHeight - element.clientHeight - 300;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await otherPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` }).fill("Chegou com a pílula");
  await otherPage.getByRole("button", { name: "Enviar mensagem" }).click();
  await expect(page.getByRole("button", { name: "Novas mensagens" })).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();

  expect(results.violations).toEqual([]);
});
