import { expect, test } from "../fixtures";

test("as Mensagens enviadas em sequência rápida ficam na ordem do envio, também depois de recarregar", async ({
  loggedInPage: page,
  publicChannel: channel,
}) => {
  await page.goto(`/conversas/${channel.id}`);
  const box = page.getByRole("textbox", { name: `Mensagem para #${channel.name}` });
  const items = page
    .getByRole("region", { name: `Mensagens de #${channel.name}` })
    .getByRole("listitem");

  for (const text of ["primeira", "segunda", "terceira"]) {
    await box.fill(text);
    await box.press("Enter");
  }

  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText("primeira");
  await expect(items.nth(1)).toContainText("segunda");
  await expect(items.nth(2)).toContainText("terceira");
  await expect(items.getByText("Enviando…")).toHaveCount(0);

  await page.reload();

  const afterReload = page
    .getByRole("region", { name: `Mensagens de #${channel.name}` })
    .getByRole("listitem");
  await expect(afterReload).toHaveCount(3);
  await expect(afterReload.nth(0)).toContainText("primeira");
  await expect(afterReload.nth(1)).toContainText("segunda");
  await expect(afterReload.nth(2)).toContainText("terceira");
});
