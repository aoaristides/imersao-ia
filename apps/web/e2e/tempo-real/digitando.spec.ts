import type { Locator } from "@playwright/test";
import { expect, test } from "../fixtures";
import { addMember } from "../support/database";

/**
 * Escreve na caixa até quem observa ver o aviso. O primeiro aviso pode sair antes de a aba dele
 * entrar na sala da Conversa (a página conecta antes de a abertura ser confirmada), e o aviso não
 * é reenviado: esvaziar e escrever de novo avisa de novo a cada tentativa.
 */
async function typeUntilSeen(composer: Locator, text: string, seenIn: Locator): Promise<void> {
  await expect(async () => {
    await composer.fill("");
    await composer.fill(text);
    await expect(seenIn).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
}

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

  await typeUntilSeen(composer, "Estou escrevendo", firstPage.getByText("Bruno Lima está digitando…"));

  await composer.press("Enter");
  // Bem antes dos 5 s da expiração: quem some é o aviso de que parou, e não o prazo.
  await expect(firstPage.getByText("Bruno Lima está digitando…")).toHaveCount(0, { timeout: 2_000 });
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
  await typeUntilSeen(composer, "Vou apagar", firstPage.getByText("Bruno Lima está digitando…"));

  await composer.fill("");

  // Bem antes dos 5 s da expiração: quem some é o aviso de que parou, e não o prazo.
  await expect(firstPage.getByText("Bruno Lima está digitando…")).toHaveCount(0, { timeout: 2_000 });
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
  await typeUntilSeen(
    secondPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` }),
    "Escrevendo aqui",
    firstPage.getByText("Bruno Lima está digitando…"),
  );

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
  await typeUntilSeen(
    secondPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` }),
    "Parei de digitar",
    firstPage.getByText("Bruno Lima está digitando…"),
  );

  await firstPage.clock.fastForward(4_000);
  await expect(firstPage.getByText("Bruno Lima está digitando…")).toBeVisible();
  await firstPage.clock.fastForward(2_000);

  await expect(firstPage.getByText("Bruno Lima está digitando…")).toHaveCount(0);
});

test("cada novo aviso rearma o prazo de 5 s", async ({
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
  await secondPage.clock.install();
  const composer = secondPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` });
  await typeUntilSeen(composer, "a", firstPage.getByText("Bruno Lima está digitando…"));
  await firstPage.clock.fastForward(4_000);
  await expect(firstPage.getByText("Bruno Lima está digitando…")).toBeVisible();

  // Passado o intervalo de 3 s de quem digita, o texto novo avisa de novo, 4 s depois do primeiro aviso.
  await secondPage.clock.fastForward(3_000);
  await composer.fill("ab");
  // Sem sinal na tela de que o segundo aviso chegou: uma espera curta de verdade, fora do relógio da página.
  await firstPage.waitForTimeout(500);

  // 8 s depois do primeiro aviso: sem o rearme, o prazo de 5 s já teria tirado a Pessoa.
  await firstPage.clock.fastForward(4_000);
  await expect(firstPage.getByText("Bruno Lima está digitando…")).toBeVisible();
  await firstPage.clock.fastForward(2_000);
  await expect(firstPage.getByText("Bruno Lima está digitando…")).toHaveCount(0);
});

test("esvazia a lista quando a própria aba cai", async ({
  loggedInPage: firstPage,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  gotoConnected,
}) => {
  const secondPage = await signInInNewContext(secondPerson);
  await gotoConnected(firstPage, `/conversas/${channel.id}`);
  await gotoConnected(secondPage, `/conversas/${channel.id}`);
  await typeUntilSeen(
    secondPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` }),
    "Escrevendo",
    firstPage.getByText("Bruno Lima está digitando…"),
  );

  await firstPage.context().setOffline(true);

  // Bem antes dos 5 s da expiração: quem esvazia a lista é a queda da conexão, e não o prazo.
  await expect(firstPage.getByText("Bruno Lima está digitando…")).toHaveCount(0, { timeout: 2_000 });
  await firstPage.context().setOffline(false);
});

test("volta a receber o digitando depois de uma reconexão", async ({
  loggedInPage: firstPage,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  gotoConnected,
}) => {
  const secondPage = await signInInNewContext(secondPerson);
  await gotoConnected(firstPage, `/conversas/${channel.id}`);
  await gotoConnected(secondPage, `/conversas/${channel.id}`);
  await firstPage.context().setOffline(true);
  await expect(firstPage.locator("[data-realtime]")).toHaveAttribute("data-realtime", "disconnected");
  await firstPage.context().setOffline(false);
  await expect(firstPage.locator("[data-realtime]")).toHaveAttribute("data-realtime", "connected");
  const composer = secondPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` });

  // Esvaziar e escrever de novo avisa a cada tentativa: a primeira pode sair antes de a aba voltar à sala.
  await expect(async () => {
    await composer.fill("");
    await composer.fill("Escrevendo de novo");
    await expect(firstPage.getByText("Bruno Lima está digitando…")).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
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
  // Só o da área principal: durante o streaming do Next há uma cópia oculta da mesma Conversa fora dela.
  const indicatorOf = (page: typeof firstTab) => page.getByRole("main").getByTestId("typing-indicator");

  // O aviso da Ana já chegou ao Bruno: o dele, emitido depois, vem depois do dela no servidor, e
  // se a outra aba da Ana o tivesse recebido a linha dela traria o nome dela.
  await typeUntilSeen(
    firstTab.getByRole("textbox", { name: `Mensagem para #${channel.name}` }),
    "Ana escrevendo",
    otherPage.getByRole("main").getByText("Ana Souza está digitando…"),
  );
  await typeUntilSeen(
    otherPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` }),
    "Bruno escrevendo",
    indicatorOf(secondTab).getByText("Bruno Lima está digitando…"),
  );
  await expect(indicatorOf(secondTab)).toHaveText("Bruno Lima está digitando…");
  await expect(indicatorOf(firstTab)).toHaveText("Bruno Lima está digitando…");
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
  const indicator = firstPage.getByRole("main").getByTestId("typing-indicator");
  const heightWithout = (await indicator.boundingBox())?.height;

  await typeUntilSeen(
    secondPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` }),
    "Escrevendo",
    indicator.getByText("Bruno Lima está digitando…"),
  );

  await expect(indicator).toHaveText("Bruno Lima está digitando…");
  expect((await indicator.boundingBox())?.height).toBe(heightWithout);
  await expect(indicator).not.toHaveAttribute("aria-live");
});
