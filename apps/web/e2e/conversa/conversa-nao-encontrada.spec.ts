import { randomUUID } from "node:crypto";
import { expect, test } from "../fixtures";

test("um endereço de Conversa que não existe mostra Conversa não encontrada", async ({
  loggedInPage: page,
}) => {
  await page.goto(`/conversas/${randomUUID()}`);

  await expect(page.getByRole("heading", { name: "Conversa não encontrada" })).toBeVisible();
  await page.getByRole("link", { name: "Voltar ao início" }).click();
  await expect(page).toHaveURL("/");
});

test("um endereço que não é uuid mostra Conversa não encontrada", async ({ loggedInPage: page }) => {
  await page.goto("/conversas/nao-e-um-uuid");

  await expect(page.getByRole("heading", { name: "Conversa não encontrada" })).toBeVisible();
});
