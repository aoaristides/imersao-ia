import type { WebSocketRoute } from "@playwright/test";
import { expect, test } from "../fixtures";

test("volta a conectar e fica conectado depois que a conexão cai", async ({
  loggedInPage: page,
  publicChannel: channel,
  gotoConnected,
}) => {
  // Encaminha o WebSocket ao servidor de verdade, mas guarda a conexão para a queda ser provocada.
  let current: WebSocketRoute | undefined;
  await page.routeWebSocket(/\/socket\.io\//, (route) => {
    route.connectToServer();
    current = route;
  });
  await gotoConnected(page, `/conversas/${channel.id}`);

  await current?.close();

  const connection = page.locator("[data-realtime]");
  await expect(connection).toHaveAttribute("data-realtime", "connected");
  await page.waitForTimeout(2500);
  await expect(connection).toHaveAttribute("data-realtime", "connected");
});
