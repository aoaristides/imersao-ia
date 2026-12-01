import { expect, test } from "../fixtures";
import { addMember } from "../support/database";

test("mostra quem digita e some ao enviar", async ({
  loggedInPage: firstPage,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  gotoConnected,
}) => {
  const secondPage = await signInInNewContext(secondPerson);
  await gotoConnected(firstPage, `/conversas/${channel.id}`);
  await gotoConnected(secondPage, `/conversas/${channel.id}`);
  const composer = secondPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` });

  await composer.fill("Estou escrevendo");

  await expect(firstPage.getByText("Bruno Lima está digitando…")).toBeVisible();
  await composer.press("Enter");
  await expect(firstPage.getByText("Bruno Lima está digitando…")).toHaveCount(0);
});

test("some quando a outra Pessoa apaga o texto", async ({
  loggedInPage: firstPage,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  gotoConnected,
}) => {
  const secondPage = await signInInNewContext(secondPerson);
  await gotoConnected(firstPage, `/conversas/${channel.id}`);
  await gotoConnected(secondPage, `/conversas/${channel.id}`);
  const composer = secondPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` });
  await composer.fill("Vou apagar");
  await expect(firstPage.getByText("Bruno Lima está digitando…")).toBeVisible();

  await composer.fill("");

  await expect(firstPage.getByText("Bruno Lima está digitando…")).toHaveCount(0);
});

test("some quando a outra Pessoa troca de Conversa", async ({
  loggedInPage: firstPage,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  createChannel,
  gotoConnected,
}) => {
  const otherChannel = await createChannel({ nameSuffix: "z" });
  await addMember(otherChannel.id, secondPerson.id);
  const secondPage = await signInInNewContext(secondPerson);
  await gotoConnected(firstPage, `/conversas/${channel.id}`);
  await gotoConnected(secondPage, `/conversas/${channel.id}`);
  await secondPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` }).fill("Escrevendo aqui");
  await expect(firstPage.getByText("Bruno Lima está digitando…")).toBeVisible();

  await secondPage
    .getByRole("complementary", { name: "Workspace" })
    .getByRole("link", { name: otherChannel.name })
    .click();

  // Bem antes dos 5 s da expiração: quem some é o aviso de que parou, e não o prazo.
  await expect(firstPage.getByText("Bruno Lima está digitando…")).toHaveCount(0, { timeout: 2_000 });
});

test("some depois de 5 s sem digitar", async ({
  loggedInPage: firstPage,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  gotoConnected,
}) => {
  const secondPage = await signInInNewContext(secondPerson);
  await gotoConnected(firstPage, `/conversas/${channel.id}`);
  await gotoConnected(secondPage, `/conversas/${channel.id}`);
  await firstPage.clock.install();
  await secondPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` }).fill("Parei de digitar");
  await expect(firstPage.getByText("Bruno Lima está digitando…")).toBeVisible();

  await firstPage.clock.fastForward(4_000);
  await expect(firstPage.getByText("Bruno Lima está digitando…")).toBeVisible();
  await firstPage.clock.fastForward(2_000);

  await expect(firstPage.getByText("Bruno Lima está digitando…")).toHaveCount(0);
});

test("não mostra a própria Pessoa, nem a que digita em outra aba", async ({
  loggedInPage: firstTab,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  gotoConnected,
}) => {
  const secondTab = await firstTab.context().newPage();
  const otherPage = await signInInNewContext(secondPerson);
  await gotoConnected(firstTab, `/conversas/${channel.id}`);
  await gotoConnected(secondTab, `/conversas/${channel.id}`);
  await gotoConnected(otherPage, `/conversas/${channel.id}`);
  const indicatorOf = (page: typeof firstTab) => page.getByTestId("typing-indicator");

  await firstTab.getByRole("textbox", { name: `Mensagem para #${channel.name}` }).fill("Ana escrevendo");

  // O aviso do Bruno chega depois do da Ana: se a outra aba dela o tivesse recebido, a linha traria o nome dela.
  await otherPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` }).fill("Bruno escrevendo");
  await expect(indicatorOf(secondTab)).toHaveText("Bruno Lima está digitando…");
  await expect(indicatorOf(firstTab)).toHaveText("Bruno Lima está digitando…");
  await expect(indicatorOf(otherPage)).toHaveText("Ana Souza está digitando…");
  await expect(indicatorOf(otherPage)).not.toContainText("Bruno");
});

test("a linha do digitando não muda de altura", async ({
  loggedInPage: firstPage,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  gotoConnected,
}) => {
  const secondPage = await signInInNewContext(secondPerson);
  await gotoConnected(firstPage, `/conversas/${channel.id}`);
  await gotoConnected(secondPage, `/conversas/${channel.id}`);
  const indicator = firstPage.getByTestId("typing-indicator");
  const heightWithout = (await indicator.boundingBox())?.height;

  await secondPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` }).fill("Escrevendo");

  await expect(indicator).toHaveText("Bruno Lima está digitando…");
  expect((await indicator.boundingBox())?.height).toBe(heightWithout);
  await expect(indicator).not.toHaveAttribute("aria-live");
});
