import { expect, test } from "../fixtures";
import { addMember } from "../support/database";

test("a Mensagem que chegou em outro Canal aparece ao abri-lo", async ({
  loggedInPage: page,
  secondPerson,
  signInInNewContext,
  publicChannel: first,
  createChannel,
  gotoConnected,
}) => {
  const second = await createChannel({ nameSuffix: "b" });
  await addMember(second.id, secondPerson.id);
  const otherPage = await signInInNewContext(secondPerson);
  const text = "Chegou durante a leitura do histórico";

  // O teste sabe quando o evento chegou à aba: o quadro `message.created` com o texto.
  let eventArrived!: () => void;
  const arrival = new Promise<void>((resolve) => {
    eventArrived = resolve;
  });
  page.on("websocket", (socket) => {
    if (socket.url().includes("/socket.io/")) {
      socket.on("framereceived", (frame) => {
        if (String(frame.payload).includes(text)) {
          eventArrived();
        }
      });
    }
  });
  await gotoConnected(page, `/conversas/${first.id}`);
  await gotoConnected(otherPage, `/conversas/${second.id}`);

  // Na navegação para o Canal B, o servidor lê o histórico (sem a Mensagem) e a resposta fica
  // retida até a outra Pessoa enviar e o evento chegar à aba: a Mensagem só existe no buffer.
  let held = false;
  await page.route(new RegExp(`/conversas/${second.id}`), async (route) => {
    const request = route.request();
    if (held || request.method() !== "GET" || request.headers()["next-router-prefetch"]) {
      await route.continue();
      return;
    }
    held = true;
    const response = await route.fetch();
    await otherPage.getByRole("textbox", { name: `Mensagem para #${second.name}` }).fill(text);
    await otherPage.getByRole("button", { name: "Enviar mensagem" }).click();
    await arrival;
    await route.fulfill({ response });
  });
  await page
    .getByRole("complementary", { name: "Workspace" })
    .getByRole("link", { name: second.name })
    .click();

  await expect(page).toHaveURL(`/conversas/${second.id}`);
  const messages = page.getByRole("region", { name: `Mensagens de #${second.name}` }).getByRole("listitem");
  await expect(messages).toHaveCount(1);
  await expect(messages).toContainText(text);
  expect(held).toBe(true);
});
