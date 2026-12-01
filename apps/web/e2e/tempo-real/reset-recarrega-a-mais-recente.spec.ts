import type { WebSocketRoute } from "@playwright/test";
import { expect, test } from "../fixtures";

test("o reset traz a Mensagem gravada antes da conexão e mantém o texto da caixa e a pendente", async ({
  loggedInPage: page,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  gotoConnected,
}) => {
  // A conexão da página fica segurada: sem `connectToServer`, o socket não conecta.
  let held: WebSocketRoute | undefined;
  await page.routeWebSocket(/\/socket\.io\//, (route) => {
    held = route;
  });
  await page.goto(`/conversas/${channel.id}`);
  const box = page.getByRole("textbox", { name: `Mensagem para #${channel.name}` });
  const messages = page.getByRole("region", { name: `Mensagens de #${channel.name}` }).getByRole("listitem");
  // Uma pendente "falhou": o envio é abortado e a Mensagem fica na lista, fora do cache.
  await page.route(`**/conversas/${channel.id}`, (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await box.fill("pendente que falhou");
  await box.press("Enter");
  await expect(messages).toHaveCount(1);
  await expect(messages.first()).toContainText("Não foi possível enviar.");
  await box.fill("rascunho que não some");
  const secondPage = await signInInNewContext(secondPerson);
  await gotoConnected(secondPage, `/conversas/${channel.id}`);
  await secondPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` }).fill("gravada antes da conexão");
  await secondPage.getByRole("button", { name: "Enviar mensagem" }).click();
  // A Mensagem "enviando" já é um item da lista: só a gravada, sem o aviso, vale como gravada.
  await expect(
    secondPage.getByRole("region", { name: `Mensagens de #${channel.name}` }).getByRole("listitem"),
  ).toHaveCount(1);
  await expect(secondPage.getByText("Enviando…")).toHaveCount(0);
  await expect(messages).toHaveCount(1);

  held?.connectToServer();

  await expect(page.locator("[data-realtime]")).toHaveAttribute("data-realtime", "connected");
  // A gravada entra antes; a pendente continua no fim, ainda com o aviso de falha.
  await expect(messages).toHaveCount(2);
  await expect(messages.nth(0)).toContainText("gravada antes da conexão");
  await expect(messages.nth(1)).toContainText("pendente que falhou");
  await expect(messages.nth(1)).toContainText("Não foi possível enviar.");
  await expect(box).toHaveText("rascunho que não some");
});
