import { expect, test } from "../fixtures";
import { SESSION_COOKIE_NAME } from "../support/test-person";

test("leva a /entrar com o caminho pedido e apaga o cookie quando a API não reconhece a Sessão", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: SESSION_COOKIE_NAME, value: "token-que-ninguem-criou", url: baseURL },
  ]);

  await page.goto("/canais/geral?aba=fixados");

  await expect(page).toHaveURL("/entrar?para=%2Fcanais%2Fgeral%3Faba%3Dfixados");
  const cookies = await context.cookies();
  expect(cookies.map((cookie) => cookie.name)).not.toContain(SESSION_COOKIE_NAME);
});
