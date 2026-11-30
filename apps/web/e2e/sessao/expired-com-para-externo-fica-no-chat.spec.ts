import { expect, test } from "../fixtures";

test("a rota de sessão expirada com ?para= de caractere de controle fica no chat", async ({
  loggedInPage,
}) => {
  await loggedInPage.goto("/api/session/expired?para=%2F%09%2Foutro-site");

  await expect(loggedInPage).toHaveURL("/");
  await expect(loggedInPage.getByRole("heading", { name: "Nenhuma conversa ainda" })).toBeVisible();
});
