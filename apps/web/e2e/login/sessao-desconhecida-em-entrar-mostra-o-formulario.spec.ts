import { expect, test } from "../fixtures";
import { SESSION_COOKIE_NAME } from "../support/test-person";

test("com um cookie que a API não reconhece, Entrar mostra o formulário e apaga o cookie", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: SESSION_COOKIE_NAME, value: "token-que-ninguem-criou", url: baseURL },
  ]);

  await page.goto("/entrar");

  await expect(page).toHaveURL(/\/entrar$/);
  await expect(page.getByRole("heading", { name: "Entrar no Full Cycle" })).toBeVisible();
  await expect(page.getByLabel("E-mail")).toBeVisible();
  const cookies = await context.cookies();
  expect(cookies.map((cookie) => cookie.name)).not.toContain(SESSION_COOKIE_NAME);
});
