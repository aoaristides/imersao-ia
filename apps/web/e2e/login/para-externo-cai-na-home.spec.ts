import { expect, test } from "../fixtures";

for (const para of ["//outro-site", "https://outro-site", "/\\outro-site"]) {
  test(`com ?para=${para}, depois de entrar cai na Home`, async ({ page, person }) => {
    await page.goto(`/entrar?para=${encodeURIComponent(para)}`);

    await page.getByLabel("E-mail").fill(person.email);
    await page.getByLabel("Senha").fill(person.password);
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page).toHaveURL("/");
    await expect(page.getByRole("heading", { name: "Nenhuma conversa ainda" })).toBeVisible();
  });
}
