import { expect, test } from "../fixtures";
import { deleteSessionsOf } from "../support/database";

test("enviar com a Sessão revogada leva a Entrar com o endereço da Conversa", async ({
  loggedInPage: page,
  person,
  publicChannel: channel,
  gotoConnected,
}) => {
  await gotoConnected(page, `/conversas/${channel.id}`);
  const box = page.getByRole("textbox", { name: `Mensagem para #${channel.name}` });
  await box.fill("oi");
  await deleteSessionsOf(person.id);

  await box.press("Enter");

  await expect(page).toHaveURL(`/entrar?para=${encodeURIComponent(`/conversas/${channel.id}`)}`);
});
