import { expect, test } from "../fixtures";

const MINUTE_MS = 60_000;

test("a Mensagem seguinte do mesmo autor é compacta, e os divisores separam os dias", async ({
  loggedInPage: page,
  person,
  publicChannel: channel,
  createOtherPerson,
  seedMessages,
}) => {
  const other = await createOtherPerson("Regina Fonseca");
  const now = Date.now();
  await seedMessages(channel.id, [
    { authorId: person.id, body: "Mensagem de ontem.", at: new Date(now - 24 * 60 * MINUTE_MS) },
    { authorId: person.id, body: "Primeira de hoje.", at: new Date(now - 10 * MINUTE_MS) },
    { authorId: person.id, body: "Segunda de hoje, dois minutos depois.", at: new Date(now - 8 * MINUTE_MS) },
    { authorId: other.id, body: "Resposta de outra Pessoa.", at: new Date(now - 6 * MINUTE_MS) },
  ]);

  await page.goto(`/conversas/${channel.id}`);

  const items = page
    .getByRole("region", { name: `Mensagens de #${channel.name}` })
    .getByRole("listitem");
  await expect(items).toHaveCount(4);
  await expect(items.nth(0)).toContainText("Ontem");
  await expect(items.nth(0)).toContainText(person.name);
  await expect(items.nth(1)).toContainText("Hoje");
  await expect(items.nth(1)).toContainText(person.name);
  await expect(items.nth(2)).toContainText("Segunda de hoje");
  await expect(items.nth(2)).not.toContainText(person.name);
  await expect(items.nth(2).getByRole("img")).toHaveCount(0);
  await expect(items.nth(2).locator("time")).toHaveCount(1);
  await expect(items.nth(2)).not.toContainText("Hoje");
  await expect(items.nth(3)).toContainText("Regina Fonseca");
  await expect(items.nth(3).getByRole("img", { name: "Regina Fonseca" })).toBeVisible();
});

test("a Mensagem do mesmo autor depois do intervalo é completa", async ({
  loggedInPage: page,
  person,
  publicChannel: channel,
  seedMessages,
}) => {
  const now = Date.now();
  await seedMessages(channel.id, [
    { authorId: person.id, body: "Primeira.", at: new Date(now - 20 * MINUTE_MS) },
    { authorId: person.id, body: "Seis minutos depois.", at: new Date(now - 14 * MINUTE_MS) },
  ]);

  await page.goto(`/conversas/${channel.id}`);

  const items = page
    .getByRole("region", { name: `Mensagens de #${channel.name}` })
    .getByRole("listitem");
  await expect(items).toHaveCount(2);
  await expect(items.nth(1)).toContainText(person.name);
});
