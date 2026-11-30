import { expect, test } from "../fixtures";

test("Shift+Enter quebra a linha, Enter envia, e a Mensagem continua depois de recarregar", async ({
  loggedInPage: page,
  person,
  publicChannel: channel,
}) => {
  await page.goto(`/conversas/${channel.id}`);
  const box = page.getByRole("textbox", { name: `Mensagem para #${channel.name}` });
  const messages = page.getByRole("region", { name: `Mensagens de #${channel.name}` });

  await box.fill("primeira linha");
  await box.press("Shift+Enter");
  await box.pressSequentially("segunda linha");
  await expect(messages.getByRole("listitem")).toHaveCount(0);
  await box.press("Enter");

  const sent = messages.getByRole("listitem");
  await expect(sent).toHaveCount(1);
  await expect(sent).toContainText(person.name);
  expect(await sent.locator("p").last().innerText()).toBe("primeira linha\nsegunda linha");
  await expect(box).toBeEmpty();
  await expect(box).toBeFocused();

  await page.reload();

  const afterReload = page
    .getByRole("region", { name: `Mensagens de #${channel.name}` })
    .getByRole("listitem");
  await expect(afterReload).toHaveCount(1);
  await expect(afterReload).toContainText("segunda linha");
});

test("o botão de enviar fica desabilitado com o texto vazio", async ({ loggedInPage: page, publicChannel: channel }) => {
  await page.goto(`/conversas/${channel.id}`);
  const send = page.getByRole("button", { name: "Enviar mensagem" });

  await expect(send).toBeDisabled();
  await page.getByRole("textbox", { name: `Mensagem para #${channel.name}` }).fill("oi");
  await expect(send).toBeEnabled();
});
