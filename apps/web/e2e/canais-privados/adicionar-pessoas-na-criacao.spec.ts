import { expect, test } from "../canais-publicos/fixtures";
import { memberIdsOfChannelNamed } from "../support/database";
import {
  channelIdFromSidebar,
  chosen,
  results,
  searchBox,
  startPrivateChannelThroughDialog,
  uniqueTag,
} from "./criar-privado-pela-tela";

test("a Pessoa adicionada vê o Canal privado aparecer, com o histórico, e recebe as Mensagens novas", async ({
  loggedInPage: page,
  person,
  typedName,
  createOtherPerson,
  signInInNewContext,
  seedMessages,
}) => {
  const tag = uniqueTag();
  const invited = await createOtherPerson(`Élida ${tag}`);
  const invitedPage = await signInInNewContext(invited);
  await invitedPage.evaluate(() => {
    // A marca some se a página recarregar.
    (window as unknown as { __semRecarregar: boolean }).__semRecarregar = true;
  });
  const step = await startPrivateChannelThroughDialog(page, typedName.typed, typedName.normalized);
  await expect(searchBox(step)).toBeFocused();
  const channelId = await channelIdFromSidebar(page, typedName.normalized);
  await seedMessages(channelId, [
    { authorId: person.id, body: "Mensagem anterior à adição", at: new Date(Date.now() - 60_000) },
  ]);
  await searchBox(step).fill(`elida ${tag}`);
  await results(step).getByRole("button").click();
  await expect(chosen(step).getByRole("listitem")).toHaveCount(1);

  await step.getByRole("button", { name: "Adicionar" }).click();

  await expect(step).toBeHidden();
  await expect(page).toHaveURL(`/conversas/${channelId}`);
  const row = invitedPage.getByRole("link", { name: typedName.normalized });
  await expect(row).toBeVisible();
  await expect(row.locator("svg.lucide-lock")).toBeVisible();
  await row.click();
  const history = invitedPage.getByRole("region", { name: `Mensagens de #${typedName.normalized}` });
  await expect(history).toContainText("Mensagem anterior à adição");
  const box = page.getByRole("textbox", { name: `Mensagem para #${typedName.normalized}` });
  await box.fill("Bem-vinda ao canal");
  await box.press("Enter");
  await expect(history).toContainText("Bem-vinda ao canal");
  expect(
    await invitedPage.evaluate(() => (window as unknown as { __semRecarregar?: boolean }).__semRecarregar),
  ).toBe(true);
  expect(new Set(await memberIdsOfChannelNamed(typedName.normalized))).toEqual(new Set([person.id, invited.id]));
});

test("tudo pelo teclado: busca, escolhe, tira, escolhe de novo e adiciona", async ({
  loggedInPage: page,
  person,
  typedName,
  createOtherPerson,
}) => {
  const tag = uniqueTag();
  const invited = await createOtherPerson(`Élida ${tag}`);
  const step = await startPrivateChannelThroughDialog(page, typedName.typed, typedName.normalized);
  await expect(searchBox(step)).toBeFocused();
  await page.keyboard.type(`elida ${tag}`);
  await expect(results(step).getByRole("button")).toHaveCount(1);
  await page.keyboard.press("Tab");
  await expect(results(step).getByRole("button")).toBeFocused();

  await page.keyboard.press("Enter");

  await expect(searchBox(step)).toBeFocused();
  await expect(chosen(step).getByRole("listitem")).toHaveCount(1);
  await page.keyboard.press("Tab");
  await expect(chosen(step).getByRole("button", { name: `Tirar Élida ${tag}` })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(chosen(step)).toHaveCount(0);
  await expect(step.getByRole("button", { name: "Adicionar" })).toBeDisabled();
  await expect(searchBox(step)).toBeFocused();
  await expect(results(step).getByRole("button")).toHaveCount(1);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(chosen(step).getByRole("listitem")).toHaveCount(1);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(step.getByRole("button", { name: "Pular" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(step.getByRole("button", { name: "Adicionar" })).toBeFocused();

  await page.keyboard.press("Enter");

  await expect(step).toBeHidden();
  await expect(page).toHaveURL(/\/conversas\/[0-9a-f-]{36}$/);
  expect(new Set(await memberIdsOfChannelNamed(typedName.normalized))).toEqual(new Set([person.id, invited.id]));
});

test("sem resultado, o passo diz que ninguém foi encontrado", async ({ loggedInPage: page, typedName }) => {
  const step = await startPrivateChannelThroughDialog(page, typedName.typed, typedName.normalized);

  await searchBox(step).fill(`nenhuma-${uniqueTag()}`);

  await expect(step.getByRole("status")).toHaveText("Ninguém encontrado com esse nome.");
  await expect(step.getByRole("button", { name: "Adicionar" })).toBeDisabled();
});

test("a região de status anuncia a quantidade de pessoas encontradas, só depois da busca", async ({
  loggedInPage: page,
  typedName,
  createOtherPerson,
}) => {
  const tag = uniqueTag();
  await createOtherPerson(`Élida ${tag}`);
  await createOtherPerson(`Elias ${tag}`);
  const step = await startPrivateChannelThroughDialog(page, typedName.typed, typedName.normalized);
  const status = step.getByRole("status");

  await searchBox(step).fill(tag);

  await expect(status).toHaveText("2 pessoas encontradas");
  await searchBox(step).fill(`elida ${tag}`);
  await expect(status).toHaveText("1 pessoa encontrada");
});
