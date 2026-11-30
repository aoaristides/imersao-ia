import { expect, test } from "../fixtures";

test("sem Sessão, um link profundo leva a Entrar com o caminho e, depois de entrar, cai nele", async ({
  page,
  person,
}) => {
  await page.goto("/canais/geral?aba=fixados");

  await expect(page).toHaveURL("/entrar?para=%2Fcanais%2Fgeral%3Faba%3Dfixados");

  await page.getByLabel("E-mail").fill(person.email);
  await page.getByLabel("Senha").fill(person.password);
  await page.getByRole("button", { name: "Entrar" }).click();

  // O caminho ainda não existe na F01: basta cair nele para provar o destino.
  await expect(page).toHaveURL("/canais/geral?aba=fixados");
});
