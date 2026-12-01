import { expect, test } from "../fixtures";

const BANNER_TEXT = "Sem conexão em tempo real. Reconectando…";

/** O atraso da faixa de conexão (LLD, "Valores e configuração"). */
const BANNER_DELAY_MS = 3_000;

test("a faixa aparece depois de 3 s offline e some ao voltar", async ({
  loggedInPage: page,
  publicChannel: channel,
  gotoConnected,
}) => {
  await gotoConnected(page, `/conversas/${channel.id}`);
  const banner = page.getByRole("status").filter({ hasText: BANNER_TEXT });
  const connection = page.locator("[data-realtime]");
  const box = page.getByRole("textbox", { name: `Mensagem para #${channel.name}` });
  await box.focus();

  await page.context().setOffline(true);

  // O socket cai na hora com o `offline` do navegador, e a faixa espera o atraso.
  await expect(connection).toHaveAttribute("data-realtime", "disconnected");
  const droppedAt = Date.now();
  // Mostra a faixa só depois do atraso: sem ele, o texto já estaria na tela agora.
  await expect(banner).toBeHidden({ timeout: 500 });
  await expect(banner).toBeVisible({ timeout: BANNER_DELAY_MS + 2_000 });
  expect(Date.now() - droppedAt).toBeGreaterThanOrEqual(BANNER_DELAY_MS - 200);
  // Não rouba o foco: a caixa de mensagem o mantém.
  await expect(box).toBeFocused();

  await page.context().setOffline(false);

  await expect(connection).toHaveAttribute("data-realtime", "connected");
  await expect(banner).toBeHidden();
});

test("uma queda curta não mostra a faixa", async ({
  loggedInPage: page,
  publicChannel: channel,
  gotoConnected,
}) => {
  await gotoConnected(page, `/conversas/${channel.id}`);
  const banner = page.getByRole("status").filter({ hasText: BANNER_TEXT });
  const connection = page.locator("[data-realtime]");

  await page.context().setOffline(true);
  await expect(connection).toHaveAttribute("data-realtime", "disconnected");
  // Menos que o atraso, e mais que o tempo de a faixa aparecer se o atraso não existisse.
  await page.waitForTimeout(1_000);
  await expect(banner).toBeHidden({ timeout: 100 });
  await page.context().setOffline(false);

  await expect(connection).toHaveAttribute("data-realtime", "connected");
  // Fica conectada além do atraso, sem faixa.
  await page.waitForTimeout(BANNER_DELAY_MS + 500);
  await expect(banner).toBeHidden({ timeout: 100 });
});

test("a faixa aparece quando a primeira conexão não acontece", async ({
  loggedInPage: page,
  publicChannel: channel,
}) => {
  // Aceita o WebSocket no navegador e não o encaminha ao servidor: a conexão não se completa.
  let attempted: () => void = () => {};
  const socketAttempted = new Promise<void>((resolve) => {
    attempted = resolve;
  });
  await page.routeWebSocket(/\/socket\.io\//, () => attempted());
  const banner = page.getByRole("status").filter({ hasText: BANNER_TEXT });

  await page.goto(`/conversas/${channel.id}`);

  // A tentativa de conexão prova que a página já hidratou: antes disso a faixa não existiria.
  await socketAttempted;
  await expect(page.locator("[data-realtime]")).toHaveAttribute("data-realtime", "connecting");
  await expect(banner).toBeHidden({ timeout: 500 });
  await expect(banner).toBeVisible({ timeout: BANNER_DELAY_MS + 2_000 });
});

test("durante a queda, o envio segue a F02", async ({
  loggedInPage: page,
  person,
  publicChannel: channel,
  seedMessages,
  gotoConnected,
}) => {
  const start = Date.now() - 24 * 3_600_000;
  await seedMessages(
    channel.id,
    Array.from({ length: 40 }, (_, index) => ({
      authorId: person.id,
      body: `mensagem ${index + 1}`,
      at: new Date(start + index * 60_000),
    })),
  );
  await gotoConnected(page, `/conversas/${channel.id}`);
  const region = page.getByRole("region", { name: `Mensagens de #${channel.name}` });
  const banner = page.getByRole("status").filter({ hasText: BANNER_TEXT });
  const box = page.getByRole("textbox", { name: `Mensagem para #${channel.name}` });
  await expect(region.getByText("mensagem 40", { exact: true })).toBeInViewport();

  await page.context().setOffline(true);
  await expect(banner).toBeVisible({ timeout: BANNER_DELAY_MS + 2_000 });

  // A Pessoa lê: rola o histórico que já está na tela.
  await region.evaluate((element) => {
    element.scrollTop = 0;
  });
  await expect(region.getByText("mensagem 40", { exact: true })).not.toBeInViewport();
  await box.fill("Enviada na queda");
  await box.press("Enter");

  const sent = region.getByRole("listitem").filter({ hasText: "Enviada na queda" });
  await expect(sent).toContainText("Não foi possível enviar.");
  await expect(sent.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  await expect(banner).toBeVisible();
});
