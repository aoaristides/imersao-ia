import { expect, test } from "../fixtures";

test("mostra a mensagem abaixo da Senha, limpa a Senha, foca nela e mantém o e-mail", async ({
  page,
  person,
}) => {
  await page.goto("/entrar");
  await expect(page.getByLabel("E-mail")).toBeFocused();

  await page.getByLabel("E-mail").fill(person.email);
  await page.getByLabel("Senha").fill("senha-errada");
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(
    page.getByText("E-mail ou senha incorretos. Confira os dados e tente de novo."),
  ).toBeVisible();
  await expect(page.getByLabel("Senha")).toHaveValue("");
  await expect(page.getByLabel("Senha")).toBeFocused();
  await expect(page.getByLabel("Senha")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("E-mail")).toHaveValue(person.email);
  await expect(page).toHaveURL(/\/entrar$/);
});
