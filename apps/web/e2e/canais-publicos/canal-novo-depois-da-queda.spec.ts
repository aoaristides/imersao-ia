import type { Request } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { deleteEventsEpoch } from "../support/redis";
import { createChannelThroughDialog } from "./criar-pela-tela";
import { expect, test } from "./fixtures";

/** A leitura da lista de Conversas pelo BFF: é o que o `reset` dispara. */
function isConversationsRead(request: Request): boolean {
  return request.method() === "GET" && new URL(request.url()).pathname === "/api/conversations";
}

test("o reset recarrega a lista e traz o Canal criado durante a queda", async ({
  loggedInPage: creatorPage,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  gotoConnected,
}) => {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
  const newName = `e2e-queda-${suffix}`;
  const otherPage = await signInInNewContext(secondPerson);
  await gotoConnected(otherPage, `/conversas/${channel.id}`);
  const connection = otherPage.locator("[data-realtime]");
  const sidebar = otherPage.getByRole("complementary", { name: "Workspace" });
  await otherPage.context().setOffline(true);
  await expect(connection).toHaveAttribute("data-realtime", "disconnected");
  await createChannelThroughDialog(creatorPage, `E2E Queda ${suffix}`);
  // Com a época apagada, o cursor da aba que caiu vale como perdido: o `sync` volta com `reset`.
  await deleteEventsEpoch();
  const listRead = otherPage.waitForRequest(isConversationsRead);

  await otherPage.context().setOffline(false);

  await listRead;
  await expect(connection).toHaveAttribute("data-realtime", "connected");
  await expect(sidebar.getByRole("link", { name: newName })).toBeVisible();
});
