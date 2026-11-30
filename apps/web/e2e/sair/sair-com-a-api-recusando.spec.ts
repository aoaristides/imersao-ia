import { expect, test } from "../fixtures";
import { deleteSessionsOf } from "../support/database";
import { SESSION_COOKIE_NAME } from "../support/test-person";

test("vai para Entrar e apaga o cookie mesmo quando a API recusa a saída", async ({
  loggedInPage: page,
  person,
}) => {
  // Sem a Sessão no banco, a API responde 401 ao DELETE.
  await deleteSessionsOf(person.id);
  await page.getByRole("button", { name: `Menu de ${person.name}` }).click();

  await page.getByRole("menuitem", { name: "Sair do Full Cycle" }).click();

  await expect(page).toHaveURL(/\/entrar$/);
  const cookies = await page.context().cookies();
  expect(cookies.map((cookie) => cookie.name)).not.toContain(SESSION_COOKIE_NAME);
});
