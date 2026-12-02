import { randomUUID } from "node:crypto";
import { createChannelThroughDialog } from "./criar-pela-tela";
import { expect, test } from "./fixtures";

test("o Canal público criado por outra Pessoa aparece na barra lateral sem recarregar", async ({
  loggedInPage: creatorPage,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  gotoConnected,
}) => {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
  const newName = `e2e-alfa-${suffix}`;
  const otherPage = await signInInNewContext(secondPerson);
  await gotoConnected(otherPage, `/conversas/${channel.id}`);
  const box = otherPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` });
  await box.focus();
  // A marca some se a página recarregar.
  await otherPage.evaluate(() => {
    (window as unknown as { __semRecarregar: boolean }).__semRecarregar = true;
  });
  const sidebar = otherPage.getByRole("complementary", { name: "Workspace" });

  await createChannelThroughDialog(creatorPage, `E2E Alfa ${suffix}`);

  // Em ordem alfabética: `e2e-alfa-…` vem antes de `e2e-canal-…`, e não no fim da lista.
  await expect(sidebar.getByRole("link", { name: /^e2e-/ })).toHaveText([newName, channel.name]);
  await expect(box).toBeFocused();
  await expect(otherPage).toHaveURL(`/conversas/${channel.id}`);
  expect(await otherPage.evaluate(() => (window as unknown as { __semRecarregar?: boolean }).__semRecarregar)).toBe(
    true,
  );
});
