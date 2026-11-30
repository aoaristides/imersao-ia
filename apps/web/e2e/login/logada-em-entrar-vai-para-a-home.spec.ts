import { expect, test } from "../fixtures";

test("quem já está logada e abre Entrar vai para a Home", async ({ loggedInPage }) => {
  await loggedInPage.goto("/entrar");

  await expect(loggedInPage).toHaveURL("/");
  await expect(loggedInPage.getByRole("heading", { name: "Nenhuma conversa ainda" })).toBeVisible();
});
