import { expect, test } from "../fixtures";
import { SESSION_COOKIE_NAME } from "../support/test-person";

test("leva a /entrar e apaga o cookie quando a API não reconhece a Sessão", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: SESSION_COOKIE_NAME, value: "token-que-ninguem-criou", url: baseURL },
  ]);

  await page.goto("/");

  await expect(page).toHaveURL(/\/entrar$/);
  const cookies = await context.cookies();
  expect(cookies.map((cookie) => cookie.name)).not.toContain(SESSION_COOKIE_NAME);
});
