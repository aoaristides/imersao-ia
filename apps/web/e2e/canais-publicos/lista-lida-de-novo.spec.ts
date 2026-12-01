import type { Request } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { insertChannel } from "../support/database";
import { createChannelThroughDialog } from "./criar-pela-tela";
import { expect, test } from "./fixtures";

/** A leitura da lista de Conversas pelo BFF. */
function isConversationsRead(request: Request): boolean {
  return request.method() === "GET" && new URL(request.url()).pathname === "/api/conversations";
}

test("a barra lateral que monta depois do sync lê a lista de novo", async ({
  loggedInPage: page,
  publicChannel: channel,
  gotoConnected,
}) => {
  await page.setViewportSize({ width: 600, height: 900 });
  await gotoConnected(page, `/conversas/${channel.id}`);
  const listRead = page.waitForRequest(isConversationsRead);

  // Abaixo de `md`, a barra lateral da gaveta só monta quando ela abre, bem depois do `sync`.
  await page.getByRole("button", { name: "Abrir navegação" }).click();

  await listRead;
  await expect(page.getByRole("dialog", { name: "Navegação" }).getByRole("link", { name: channel.name })).toBeVisible();
});

test("a lista que o servidor renderiza de novo substitui a do cache", async ({
  loggedInPage: creatorPage,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  gotoConnected,
}) => {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
  const otherPage = await signInInNewContext(secondPerson);
  await gotoConnected(otherPage, `/conversas/${channel.id}`);
  const sidebar = otherPage.getByRole("complementary", { name: "Workspace" });
  // O evento põe a lista no cache do cliente.
  await createChannelThroughDialog(creatorPage, `E2E Cache ${suffix}`);
  await expect(sidebar.getByRole("link", { name: `e2e-cache-${suffix}` })).toBeVisible();
  // Um Canal que nenhum evento anuncia, como os do comando de canais.
  const silent = await insertChannel({ memberIds: [secondPerson.id], nameSuffix: "silencioso" });

  await otherPage.evaluate(() => {
    (window as unknown as { next: { router: { refresh: () => void } } }).next.router.refresh();
  });

  await expect(sidebar.getByRole("link", { name: silent.name })).toBeVisible();
});
