import { expect, test } from "../fixtures";

test("abre o Canal com o cabeçalho, as Mensagens mais recentes e o foco na caixa", async ({
  loggedInPage: page,
  person,
  publicChannel: channel,
  createOtherPerson,
  seedMessages,
}) => {
  const other = await createOtherPerson("Luiz Carlos");
  await seedMessages(channel.id, [
    { authorId: other.id, body: "O cliente pediu o perfil com fuso horário.", at: new Date("2026-11-09T17:10:00Z") },
    { authorId: person.id, body: "Está no escopo.", at: new Date("2026-11-09T17:12:00Z") },
    { authorId: other.id, body: "Roteiro da demo pronto.", at: new Date("2026-11-09T17:58:00Z") },
  ]);

  await page.goto(`/conversas/${channel.id}`);

  await expect(page.getByRole("heading", { name: channel.name, level: 1 })).toBeVisible();
  await expect(page.getByText(channel.topic).first()).toBeVisible();
  const messages = page.getByRole("region", { name: `Mensagens de #${channel.name}` });
  const items = messages.getByRole("listitem");
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText("Luiz Carlos");
  await expect(items.nth(0)).toContainText("14:10");
  await expect(items.nth(0)).toContainText("O cliente pediu o perfil com fuso horário.");
  await expect(items.nth(1)).toContainText(person.name);
  await expect(items.nth(2)).toContainText("Roteiro da demo pronto.");
  await expect(items.nth(2)).toBeInViewport();
  await expect(page.getByRole("textbox", { name: `Mensagem para #${channel.name}` })).toBeFocused();
});
