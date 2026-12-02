import { countChannelsNamed, deleteSessionsOf } from "../support/database";
import { expect, test } from "./fixtures";

const FAILURE_TEXT = "Não foi possível criar o canal. Tente de novo.";
const TOPIC = "Metas e prioridades do trimestre";

test("a falha mantém o que foi preenchido e a nova tentativa cria um Canal só", async ({
  loggedInPage: page,
  typedName,
}) => {
  let attempts = 0;
  await page.route("**/*", async (route) => {
    if (!route.request().headers()["next-action"]) {
      await route.continue();
      return;
    }
    attempts += 1;
    if (attempts === 1) {
      // O pedido chega à API e cria o Canal, mas a resposta nunca volta ao navegador.
      await route.fetch();
      await route.abort();
      return;
    }
    await route.continue();
  });
  await page.getByRole("button", { name: "Adicionar canal" }).click();
  const dialog = page.getByRole("dialog", { name: "Criar canal" });
  await dialog.getByLabel("Nome").fill(typedName.typed);
  await dialog.getByLabel("Tópico").fill(TOPIC);

  await dialog.getByRole("button", { name: "Criar canal" }).click();

  await expect(dialog.getByRole("alert")).toHaveText(FAILURE_TEXT);
  await expect(dialog.getByLabel("Nome")).toHaveValue(typedName.normalized);
  await expect(dialog.getByLabel("Tópico")).toHaveValue(TOPIC);
  expect(await countChannelsNamed(typedName.normalized)).toBe(1);

  await dialog.getByRole("button", { name: "Criar canal" }).click();

  // Com outro `client_id`, a nova tentativa daria "nome em uso": com o mesmo, devolve o Canal criado.
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/conversas\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: `Este é o começo do canal #${typedName.normalized}` })).toBeVisible();
  expect(await countChannelsNamed(typedName.normalized)).toBe(1);
  expect(attempts).toBe(2);
});

test("sem Sessão, a criação leva a Entrar", async ({ loggedInPage: page, person, typedName }) => {
  await page.getByRole("button", { name: "Adicionar canal" }).click();
  const dialog = page.getByRole("dialog", { name: "Criar canal" });
  await dialog.getByLabel("Nome").fill(typedName.typed);
  await deleteSessionsOf(person.id);

  await dialog.getByRole("button", { name: "Criar canal" }).click();

  await expect(page).toHaveURL(/\/entrar/);
  expect(await countChannelsNamed(typedName.normalized)).toBe(0);
});
