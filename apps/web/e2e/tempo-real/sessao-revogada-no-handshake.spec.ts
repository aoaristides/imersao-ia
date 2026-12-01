import type { WebSocketRoute } from "@playwright/test";
import { expect, test } from "../fixtures";
import { deleteSessionsOf } from "../support/database";

test("vai para Entrar quando o handshake recusa a Sessão", async ({
  loggedInPage: page,
  person,
  publicChannel: channel,
}) => {
  // Encaminha o WebSocket ao servidor de verdade, mas guarda a conexão para a queda ser provocada.
  const connections: WebSocketRoute[] = [];
  await page.routeWebSocket(/\/socket\.io\//, (route) => {
    route.connectToServer();
    connections.push(route);
  });
  await page.goto(`/conversas/${channel.id}`);
  await expect(page.locator("[data-realtime]")).toHaveAttribute("data-realtime", "connected");
  await deleteSessionsOf(person.id);

  await connections[connections.length - 1].close();

  await expect(page).toHaveURL(`/entrar?para=${encodeURIComponent(`/conversas/${channel.id}`)}`);
  await expect(page.getByRole("heading", { name: "Entrar no Full Cycle" })).toBeVisible();
});
