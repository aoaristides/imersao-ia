import type { WebSocketRoute } from "@playwright/test";
import { expect, test } from "../fixtures";

test("o reset traz a Mensagem gravada antes da conexão e mantém o texto da caixa", async ({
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
  const messages = page.getByRole("region", { name: `Mensagens de #${channel.name}` }).getByRole("listitem");
  await expect(messages).toHaveCount(0);

  held?.connectToServer();

  await expect(page.locator("[data-realtime]")).toHaveAttribute("data-realtime", "connected");
  await expect(messages).toHaveCount(1);
  await expect(messages).toContainText("gravada antes da conexão");
  await expect(box).toHaveText("rascunho que não some");
});
