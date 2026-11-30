import { expect, test } from "../fixtures";

test("depois da quinta senha errada, a tentativa seguinte avisa que há tentativas demais e mantém os campos", async ({
  page,
  person,
}) => {
  await page.goto("/entrar");
  for (let attempt = 0; attempt < 5; attempt++) {
    await page.getByLabel("E-mail").fill(person.email);
    await page.getByLabel("Senha").fill("senha-errada");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
  }

  await page.getByLabel("Senha").fill(person.password);
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page.getByRole("alert").filter({ hasText: "Muitas" })).toHaveText(
    "Muitas tentativas de entrar. Aguarde alguns minutos e tente de novo.",
  );
  await expect(page.getByLabel("E-mail")).toHaveValue(person.email);
  await expect(page.getByLabel("Senha")).toHaveValue(person.password);
  await expect(page).toHaveURL(/\/entrar$/);
});
