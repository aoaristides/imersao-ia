import type { Page, WebSocket } from "@playwright/test";
import { expect, test } from "../fixtures";

/** Um WebSocket do Socket.IO da página: "vivo" depois que o servidor respondeu e até fechar. */
type TrackedSocket = { isAlive: () => boolean };

/**
 * Os WebSockets do Socket.IO que a página abre a partir de agora (o HMR do Next fica de fora). Um
 * socket que o React descarta antes de abrir, no modo estrito do desenvolvimento, nunca fica vivo.
 */
function trackRealtimeSockets(page: Page): TrackedSocket[] {
  const sockets: TrackedSocket[] = [];
  page.on("websocket", (socket: WebSocket) => {
    if (!socket.url().includes("/socket.io/")) {
      return;
    }
    let hasAnswered = false;
    socket.on("framereceived", () => {
      hasAnswered = true;
    });
    sockets.push({ isAlive: () => hasAnswered && !socket.isClosed() });
  });
  return sockets;
}

test("mantém um socket conectado ao trocar de Canal", async ({
  loggedInPage: page,
  publicChannel: first,
  createChannel,
}) => {
  const second = await createChannel({ nameSuffix: "b" });
  const connection = page.locator("[data-realtime]");
  // A página da entrada já abriu o socket dela; só as conexões da página seguinte entram na conta.
  await expect(connection).toHaveAttribute("data-realtime", "connected");
  const sockets = trackRealtimeSockets(page);
  await page.goto(`/conversas/${first.id}`);
  await expect(connection).toHaveAttribute("data-realtime", "connected");
  const socketsBeforeSwitch = sockets.length;

  await page
    .getByRole("complementary", { name: "Workspace" })
    .getByRole("link", { name: second.name })
    .click();

  await expect(page).toHaveURL(`/conversas/${second.id}`);
  await expect(connection).toHaveAttribute("data-realtime", "connected");
  expect(sockets).toHaveLength(socketsBeforeSwitch);
  expect(sockets.filter((socket) => socket.isAlive())).toHaveLength(1);
});

test("conecta as abas de duas Pessoas no mesmo Canal", async ({
  loggedInPage: firstPage,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
}) => {
  const secondPage = await signInInNewContext(secondPerson);
  await firstPage.goto(`/conversas/${channel.id}`);

  await secondPage.goto(`/conversas/${channel.id}`);

  await expect(secondPage.getByRole("region", { name: `Mensagens de #${channel.name}` })).toBeVisible();
  await expect(firstPage.getByRole("region", { name: `Mensagens de #${channel.name}` })).toBeVisible();
  await expect(firstPage.locator("[data-realtime]")).toHaveAttribute("data-realtime", "connected");
  await expect(secondPage.locator("[data-realtime]")).toHaveAttribute("data-realtime", "connected");
});
