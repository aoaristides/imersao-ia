import type { APIResponse, Request, Route } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { deleteEventsEpoch } from "../support/redis";
import { createChannelThroughDialog } from "./criar-pela-tela";
import { expect, test } from "./fixtures";

/** A leitura da lista de Conversas pelo BFF: é o que o `reset` dispara. */
function isConversationsRead(request: Request): boolean {
  return request.method() === "GET" && new URL(request.url()).pathname === "/api/conversations";
}

test("o Canal que chega durante a leitura do reset não some quando a leitura termina", async ({
  loggedInPage: creatorPage,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  gotoConnected,
}) => {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
  const newName = `e2e-durante-${suffix}`;
  const otherPage = await signInInNewContext(secondPerson);
  await gotoConnected(otherPage, `/conversas/${channel.id}`);
  const connection = otherPage.locator("[data-realtime]");
  const sidebar = otherPage.getByRole("complementary", { name: "Workspace" });
  // A leitura do `reset` busca a lista na hora, mas só a entrega à página quando o teste mandar: a
  // lista que ela entrega é anterior ao Canal.
  let held: { route: Route; response: APIResponse } | undefined;
  await otherPage.route(
    (url) => url.pathname === "/api/conversations",
    async (route) => {
      held = { route, response: await route.fetch() };
    },
  );
  await otherPage.context().setOffline(true);
  await expect(connection).toHaveAttribute("data-realtime", "disconnected");
  await deleteEventsEpoch();
  const listRead = otherPage.waitForRequest(isConversationsRead);
  await otherPage.context().setOffline(false);
  await listRead;
  await expect.poll(() => held !== undefined).toBe(true);
  await createChannelThroughDialog(creatorPage, `E2E Durante ${suffix}`);
  await expect(sidebar.getByRole("link", { name: newName })).toBeVisible();

  await held?.route.fulfill({ response: held.response });

  // Dois quadros depois da entrega: o resultado da leitura já foi aplicado à lista.
  await otherPage.waitForLoadState("networkidle");
  await otherPage.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(sidebar.getByRole("link", { name: newName })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: channel.name })).toBeVisible();
});
