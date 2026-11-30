import { expect, test } from "../fixtures";
import { deleteSessionsOf } from "../support/database";

test("a próxima navegação leva a Entrar quando a Sessão foi revogada", async ({ loggedInPage, person }) => {
  await deleteSessionsOf(person.id);

  await loggedInPage.goto("/");

  await expect(loggedInPage).toHaveURL(/\/entrar/);
  await expect(loggedInPage.getByRole("heading", { name: "Entrar no Full Cycle" })).toBeVisible();
});
