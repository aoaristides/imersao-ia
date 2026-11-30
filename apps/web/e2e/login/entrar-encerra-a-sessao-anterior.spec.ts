import { expect, test } from "../fixtures";
import { countSessionsOf } from "../support/database";
import { SESSION_COOKIE_NAME } from "../support/test-person";

test("entrar com o cookie de uma Sessão válida encerra a anterior", async ({
  loggedInPage,
  person,
}) => {
  const context = loggedInPage.context();
  const previous = (await context.cookies()).find((cookie) => cookie.name === SESSION_COOKIE_NAME);
  if (!previous) {
    throw new Error("A fixture loggedInPage não deixou o cookie de sessão.");
  }
  await context.clearCookies();
  await loggedInPage.goto("/entrar");
  await context.addCookies([previous]);
  await loggedInPage.getByLabel("E-mail").fill(person.email);
  await loggedInPage.getByLabel("Senha").fill(person.password);

  await loggedInPage.getByRole("button", { name: "Entrar" }).click();

  await expect(loggedInPage).toHaveURL("/");
  const current = (await context.cookies()).find((cookie) => cookie.name === SESSION_COOKIE_NAME);
  expect(current?.value).not.toBe(previous.value);
  await expect.poll(() => countSessionsOf(person.id)).toBe(1);
});

test("entrar segue quando o encerramento da anterior não é confirmado", async ({ page, person }) => {
  await page.goto("/entrar");
  await page.context().addCookies([
    { name: SESSION_COOKIE_NAME, value: "token-desconhecido", url: "http://localhost:3000" },
  ]);
  await page.getByLabel("E-mail").fill(person.email);
  await page.getByLabel("Senha").fill(person.password);

  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Nenhuma conversa ainda" })).toBeVisible();
});
