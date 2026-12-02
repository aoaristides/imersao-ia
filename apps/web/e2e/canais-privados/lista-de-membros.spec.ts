import { expect, test } from "../canais-publicos/fixtures";
import { insertChannel, memberIdsOfChannelNamed } from "../support/database";
import { chosen, results, searchBox, uniqueTag } from "./criar-privado-pela-tela";

/** Um Canal privado de teste com as Pessoas passadas como Membros. */
function privateChannelOf(memberIds: string[]) {
  return insertChannel({ memberIds, nameSuffix: "membros", kind: "private_channel" });
}

test("o cabeçalho mostra a quantidade e abre a lista", async ({
  loggedInPage: page,
  person,
  createOtherPerson,
  gotoConnected,
}) => {
  const tag = uniqueTag();
  const first = await createOtherPerson(`Ágata ${tag}`);
  const second = await createOtherPerson(`Zélia ${tag}`);
  const channel = await privateChannelOf([person.id, first.id, second.id]);
  await gotoConnected(page, `/conversas/${channel.id}`);

  await page.getByRole("button", { name: "Membros: 3" }).click();

  const dialog = page.getByRole("dialog", { name: `Membros de #${channel.name}` });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("list", { name: "Membros" }).getByRole("listitem")).toHaveCount(3);
});

test("a lista mostra (você) em ordem", async ({
  loggedInPage: page,
  person,
  createOtherPerson,
  gotoConnected,
}) => {
  const tag = uniqueTag();
  const first = await createOtherPerson(`Ágata ${tag}`);
  const channel = await privateChannelOf([person.id, first.id]);
  await gotoConnected(page, `/conversas/${channel.id}`);

  await page.getByRole("button", { name: "Membros: 2" }).click();

  const members = page
    .getByRole("dialog", { name: `Membros de #${channel.name}` })
    .getByRole("list", { name: "Membros" })
    .getByRole("listitem");
  await expect(members).toHaveCount(2);
  await expect(members.nth(0)).toContainText(`Ágata ${tag}`);
  await expect(members.nth(1)).toContainText("Ana Souza (você)");
});

test("adicionar pelo passo volta à lista com a Pessoa nova", async ({
  loggedInPage: page,
  person,
  createOtherPerson,
  gotoConnected,
}) => {
  const tag = uniqueTag();
  const first = await createOtherPerson(`Ágata ${tag}`);
  const third = await createOtherPerson(`Élida ${tag}`);
  const channel = await privateChannelOf([person.id, first.id]);
  await gotoConnected(page, `/conversas/${channel.id}`);
  await page.getByRole("button", { name: "Membros: 2" }).click();
  const dialog = page.getByRole("dialog", { name: `Membros de #${channel.name}` });
  const members = dialog.getByRole("list", { name: "Membros" }).getByRole("listitem");
  await expect(members).toHaveCount(2);
  await dialog.getByRole("button", { name: "Adicionar pessoas" }).click();
  const step = page.getByRole("dialog", { name: `Adicionar pessoas ao #${channel.name}` });
  await searchBox(step).fill(`elida ${tag}`);
  await results(step).getByRole("button").click();
  await expect(chosen(step).getByRole("listitem")).toHaveCount(1);

  await step.getByRole("button", { name: "Adicionar" }).click();

  await expect(step).toBeHidden();
  await expect(dialog).toBeVisible();
  await expect(members).toHaveCount(3);
  await expect(members.filter({ hasText: `Élida ${tag}` })).toHaveCount(1);
  expect(new Set(await memberIdsOfChannelNamed(channel.name))).toEqual(new Set([person.id, first.id, third.id]));
});

test("a quantidade do cabeçalho passa a contar a Pessoa adicionada", async ({
  loggedInPage: page,
  person,
  createOtherPerson,
  gotoConnected,
}) => {
  const tag = uniqueTag();
  const first = await createOtherPerson(`Ágata ${tag}`);
  await createOtherPerson(`Élida ${tag}`);
  const channel = await privateChannelOf([person.id, first.id]);
  await gotoConnected(page, `/conversas/${channel.id}`);
  await page.getByRole("button", { name: "Membros: 2" }).click();
  await page
    .getByRole("dialog", { name: `Membros de #${channel.name}` })
    .getByRole("button", { name: "Adicionar pessoas" })
    .click();
  const step = page.getByRole("dialog", { name: `Adicionar pessoas ao #${channel.name}` });
  await searchBox(step).fill(`elida ${tag}`);
  await results(step).getByRole("button").click();
  await step.getByRole("button", { name: "Adicionar" }).click();
  await expect(step).toBeHidden();

  await page.keyboard.press("Escape");

  await expect(page.getByRole("button", { name: "Membros: 3" })).toBeVisible();
});

test("Voltar no passo de adicionar mostra a lista de novo, sem adicionar ninguém", async ({
  loggedInPage: page,
  person,
  createOtherPerson,
  gotoConnected,
}) => {
  const first = await createOtherPerson(`Ágata ${uniqueTag()}`);
  const channel = await privateChannelOf([person.id, first.id]);
  await gotoConnected(page, `/conversas/${channel.id}`);
  await page.getByRole("button", { name: "Membros: 2" }).click();
  await page
    .getByRole("dialog", { name: `Membros de #${channel.name}` })
    .getByRole("button", { name: "Adicionar pessoas" })
    .click();
  const step = page.getByRole("dialog", { name: `Adicionar pessoas ao #${channel.name}` });

  await step.getByRole("button", { name: "Voltar" }).click();

  const dialog = page.getByRole("dialog", { name: `Membros de #${channel.name}` });
  await expect(dialog.getByRole("list", { name: "Membros" }).getByRole("listitem")).toHaveCount(2);
  expect(new Set(await memberIdsOfChannelNamed(channel.name))).toEqual(new Set([person.id, first.id]));
});

test("o X no passo de adicionar mostra a lista de novo", async ({
  loggedInPage: page,
  person,
  createOtherPerson,
  gotoConnected,
}) => {
  const first = await createOtherPerson(`Ágata ${uniqueTag()}`);
  const channel = await privateChannelOf([person.id, first.id]);
  await gotoConnected(page, `/conversas/${channel.id}`);
  await page.getByRole("button", { name: "Membros: 2" }).click();
  await page
    .getByRole("dialog", { name: `Membros de #${channel.name}` })
    .getByRole("button", { name: "Adicionar pessoas" })
    .click();
  const step = page.getByRole("dialog", { name: `Adicionar pessoas ao #${channel.name}` });
  await expect(step).toBeVisible();

  await step.getByRole("button", { name: "Fechar" }).click();

  await expect(page.getByRole("dialog", { name: `Membros de #${channel.name}` })).toBeVisible();
  await expect(step).toBeHidden();
});

test("Tentar de novo relê a lista depois de uma falha", async ({
  loggedInPage: page,
  person,
  createOtherPerson,
  gotoConnected,
}) => {
  const first = await createOtherPerson(`Ágata ${uniqueTag()}`);
  const channel = await privateChannelOf([person.id, first.id]);
  await gotoConnected(page, `/conversas/${channel.id}`);
  const membersPath = `**/api/conversations/${channel.id}/members`;
  await page.route(membersPath, (route) => route.abort());
  await page.getByRole("button", { name: "Membros: 2" }).click();
  const dialog = page.getByRole("dialog", { name: `Membros de #${channel.name}` });
  await expect(dialog.getByRole("alert")).toHaveText("Não foi possível carregar os membros.");
  await page.unroute(membersPath);

  await dialog.getByRole("button", { name: "Tentar de novo" }).click();

  await expect(dialog.getByRole("list", { name: "Membros" }).getByRole("listitem")).toHaveCount(2);
  await expect(dialog.getByRole("alert")).toHaveCount(0);
});

test("Esc no passo de adicionar mostra a lista de novo", async ({
  loggedInPage: page,
  person,
  createOtherPerson,
  gotoConnected,
}) => {
  const first = await createOtherPerson(`Ágata ${uniqueTag()}`);
  const channel = await privateChannelOf([person.id, first.id]);
  await gotoConnected(page, `/conversas/${channel.id}`);
  await page.getByRole("button", { name: "Membros: 2" }).click();
  await page
    .getByRole("dialog", { name: `Membros de #${channel.name}` })
    .getByRole("button", { name: "Adicionar pessoas" })
    .click();
  const step = page.getByRole("dialog", { name: `Adicionar pessoas ao #${channel.name}` });
  await expect(step).toBeVisible();

  await page.keyboard.press("Escape");

  await expect(page.getByRole("dialog", { name: `Membros de #${channel.name}` })).toBeVisible();
  await expect(step).toBeHidden();
});

test("a quantidade e a lista mudam sem recarregar na aba da outra Pessoa", async ({
  loggedInPage: page,
  person,
  createOtherPerson,
  signInInNewContext,
  gotoConnected,
}) => {
  const tag = uniqueTag();
  const other = await createOtherPerson(`Bruno ${tag}`);
  await createOtherPerson(`Élida ${tag}`);
  const channel = await privateChannelOf([person.id, other.id]);
  const otherPage = await signInInNewContext(other);
  await gotoConnected(otherPage, `/conversas/${channel.id}`);
  await otherPage.getByRole("button", { name: "Membros: 2" }).click();
  const otherMembers = otherPage
    .getByRole("dialog", { name: `Membros de #${channel.name}` })
    .getByRole("list", { name: "Membros" })
    .getByRole("listitem");
  await expect(otherMembers).toHaveCount(2);
  // A marca some se a página recarregar.
  await otherPage.evaluate(() => {
    (window as unknown as { __semRecarregar: boolean }).__semRecarregar = true;
  });
  await gotoConnected(page, `/conversas/${channel.id}`);
  await page.getByRole("button", { name: "Membros: 2" }).click();
  await page
    .getByRole("dialog", { name: `Membros de #${channel.name}` })
    .getByRole("button", { name: "Adicionar pessoas" })
    .click();
  const step = page.getByRole("dialog", { name: `Adicionar pessoas ao #${channel.name}` });
  await searchBox(step).fill(`elida ${tag}`);
  await results(step).getByRole("button").click();

  await step.getByRole("button", { name: "Adicionar" }).click();

  await expect(otherMembers).toHaveCount(3);
  await expect(otherMembers.filter({ hasText: `Élida ${tag}` })).toHaveCount(1);
  await otherPage.keyboard.press("Escape");
  await expect(otherPage.getByRole("button", { name: "Membros: 3" })).toBeVisible();
  expect(
    await otherPage.evaluate(() => (window as unknown as { __semRecarregar?: boolean }).__semRecarregar),
  ).toBe(true);
});
