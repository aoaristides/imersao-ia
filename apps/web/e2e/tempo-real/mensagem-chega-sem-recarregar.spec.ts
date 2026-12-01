import { expect, test } from "../fixtures";

test("a Mensagem da outra Pessoa aparece sem recarregar", async ({
  loggedInPage: firstPage,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  gotoConnected,
}) => {
  const secondPage = await signInInNewContext(secondPerson);
  await gotoConnected(firstPage, `/conversas/${channel.id}`);
  await gotoConnected(secondPage, `/conversas/${channel.id}`);
  const received = firstPage.getByRole("region", { name: `Mensagens de #${channel.name}` }).getByRole("listitem");
  await expect(received).toHaveCount(0);

  await secondPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` }).fill("Bom dia, time");
  await secondPage.getByRole("button", { name: "Enviar mensagem" }).click();

  await expect(received).toHaveCount(1);
  await expect(received).toContainText("Bom dia, time");
  await expect(received).toContainText(secondPerson.name);
});

test("a Mensagem enviada por outra aba aparece uma vez só", async ({
  loggedInPage: firstTab,
  publicChannel: channel,
  gotoConnected,
}) => {
  const secondTab = await firstTab.context().newPage();
  await gotoConnected(firstTab, `/conversas/${channel.id}`);
  await gotoConnected(secondTab, `/conversas/${channel.id}`);

  await firstTab.getByRole("textbox", { name: `Mensagem para #${channel.name}` }).fill("Enviada pela primeira aba");
  await firstTab.getByRole("button", { name: "Enviar mensagem" }).click();

  const inSecondTab = secondTab.getByRole("region", { name: `Mensagens de #${channel.name}` }).getByRole("listitem");
  await expect(inSecondTab).toHaveCount(1);
  await expect(inSecondTab).toContainText("Enviada pela primeira aba");
  // A Mensagem do evento e a resposta do envio já chegaram à aba que enviou: continua uma só.
  const inFirstTab = firstTab.getByRole("region", { name: `Mensagens de #${channel.name}` }).getByRole("listitem");
  await expect(inFirstTab).toHaveCount(1);
  await secondTab.waitForTimeout(500);
  await expect(inSecondTab).toHaveCount(1);
});
