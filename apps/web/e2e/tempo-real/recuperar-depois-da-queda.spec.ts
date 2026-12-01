import type { Page, Request } from "@playwright/test";
import { expect, test } from "../fixtures";
import { deleteEventsEpoch } from "../support/redis";

// Apagar a época vale para o Redis inteiro: o segundo teste, em paralelo, faria o primeiro receber
// `reset` e reler o histórico. Os dois rodam um depois do outro.
test.describe.configure({ mode: "serial" });

/** Quem lê as Mensagens recentes da Conversa pelo BFF: é o que o `reset` dispara. */
function isHistoryRead(request: Request, conversationId: string): boolean {
  return request.method() === "GET" && new URL(request.url()).pathname === `/api/conversations/${conversationId}/messages`;
}

/** Deixa a Conversa aberta nas duas páginas, com a primeira já conectada e sem Mensagens. */
async function openBoth(
  first: Page,
  second: Page,
  channelId: string,
  gotoConnected: (page: Page, path: string) => Promise<void>,
) {
  await gotoConnected(first, `/conversas/${channelId}`);
  await gotoConnected(second, `/conversas/${channelId}`);
}

test("a Mensagem da queda curta aparece uma vez, sem recarregar", async ({
  loggedInPage: firstPage,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  gotoConnected,
}) => {
  const secondPage = await signInInNewContext(secondPerson);
  await openBoth(firstPage, secondPage, channel.id, gotoConnected);
  const connection = firstPage.locator("[data-realtime]");
  const received = firstPage.getByRole("region", { name: `Mensagens de #${channel.name}` }).getByRole("listitem");
  // A marca some se a página recarregar.
  await firstPage.evaluate(() => {
    (window as unknown as { __semRecarregar: boolean }).__semRecarregar = true;
  });
  await firstPage.context().setOffline(true);
  await expect(connection).toHaveAttribute("data-realtime", "disconnected");
  await secondPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` }).fill("Enviada durante a queda");
  await secondPage.getByRole("button", { name: "Enviar mensagem" }).click();
  await expect(
    secondPage.getByRole("region", { name: `Mensagens de #${channel.name}` }).getByRole("listitem"),
  ).toContainText("Enviada durante a queda");
  await expect(secondPage.getByText("Enviando…")).toHaveCount(0);
  const historyReads: string[] = [];
  firstPage.on("request", (request) => {
    if (isHistoryRead(request, channel.id)) {
      historyReads.push(request.url());
    }
  });

  await firstPage.context().setOffline(false);

  await expect(connection).toHaveAttribute("data-realtime", "connected");
  await expect(received).toHaveCount(1);
  await expect(received).toContainText("Enviada durante a queda");
  // O `sync` sem `reset` não relê o histórico: a Mensagem veio do reenvio, e não de uma recarga.
  expect(historyReads).toEqual([]);
  expect(await firstPage.evaluate(() => (window as unknown as { __semRecarregar?: boolean }).__semRecarregar)).toBe(
    true,
  );
  await expect(received).toHaveCount(1);
});

test("com a época apagada, recarrega as mais recentes e mantém o texto", async ({
  loggedInPage: firstPage,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  gotoConnected,
}) => {
  const secondPage = await signInInNewContext(secondPerson);
  await openBoth(firstPage, secondPage, channel.id, gotoConnected);
  const connection = firstPage.locator("[data-realtime]");
  const box = firstPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` });
  const received = firstPage.getByRole("region", { name: `Mensagens de #${channel.name}` }).getByRole("listitem");
  await box.fill("rascunho que não some");
  await firstPage.context().setOffline(true);
  await expect(connection).toHaveAttribute("data-realtime", "disconnected");
  await secondPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` }).fill("Gravada com a época antiga");
  await secondPage.getByRole("button", { name: "Enviar mensagem" }).click();
  await expect(
    secondPage.getByRole("region", { name: `Mensagens de #${channel.name}` }).getByRole("listitem"),
  ).toContainText("Gravada com a época antiga");
  await expect(secondPage.getByText("Enviando…")).toHaveCount(0);
  await deleteEventsEpoch();
  const historyRead = firstPage.waitForRequest((request) => isHistoryRead(request, channel.id));
  await firstPage.context().setOffline(false);

  await historyRead;
  await expect(connection).toHaveAttribute("data-realtime", "connected");
  await expect(received).toHaveCount(1);
  await expect(received).toContainText("Gravada com a época antiga");
  await expect(box).toHaveText("rascunho que não some");
});
