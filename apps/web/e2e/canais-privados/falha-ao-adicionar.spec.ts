import { expect, test } from "../canais-publicos/fixtures";
import { memberIdsOfChannelNamed } from "../support/database";
import { chosen, results, searchBox, startPrivateChannelThroughDialog, uniqueTag } from "./criar-privado-pela-tela";

const FAILURE_TEXT = "Não foi possível adicionar as pessoas. Tente de novo.";

test("a falha ao adicionar mantém as escolhidas e a nova tentativa adiciona", async ({
  loggedInPage: page,
  person,
  typedName,
  createOtherPerson,
}) => {
  const tag = uniqueTag();
  const invited = await createOtherPerson(`Élida ${tag}`);
  let actions = 0;
  await page.route("**/*", async (route) => {
    if (!route.request().headers()["next-action"]) {
      await route.continue();
      return;
    }
    actions += 1;
    // A primeira Server Action cria o Canal; a segunda, a adição, nunca chega à API.
    if (actions === 2) {
      await route.abort();
      return;
    }
    await route.continue();
  });
  const step = await startPrivateChannelThroughDialog(page, typedName.typed, typedName.normalized);
  await searchBox(step).fill(`elida ${tag}`);
  await results(step).getByRole("button").click();

  await step.getByRole("button", { name: "Adicionar" }).click();

  await expect(step.getByRole("alert")).toHaveText(FAILURE_TEXT);
  await expect(chosen(step).getByRole("listitem")).toHaveText(`Élida ${tag}`);
  await expect(step).toBeVisible();
  expect(await memberIdsOfChannelNamed(typedName.normalized)).toEqual([person.id]);

  await step.getByRole("button", { name: "Adicionar" }).click();

  await expect(step).toBeHidden();
  await expect(page).toHaveURL(/\/conversas\/[0-9a-f-]{36}$/);
  expect(new Set(await memberIdsOfChannelNamed(typedName.normalized))).toEqual(new Set([person.id, invited.id]));
  expect(actions).toBe(3);
});
