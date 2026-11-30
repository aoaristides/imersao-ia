import { expect, test } from "../fixtures";

test("entra pelo formulário e chega à Home, com o cookie valendo em outra página", async ({
  page,
  context,
  person,
}) => {
  await page.goto("/entrar");

  await page.getByLabel("E-mail").fill(person.email);
  await page.getByLabel("Senha").fill(person.password);
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page).toHaveURL("/");
  const rail = page.getByRole("navigation", { name: "Seções" });
  await expect(rail.getByText("FC")).toBeVisible();
  await expect(rail.getByRole("link", { name: "Início" })).toHaveAttribute("aria-current", "page");
  await expect(rail.getByRole("img", { name: person.name })).toContainText("AS");
  await expect(page.getByRole("heading", { name: "Full Cycle" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Nenhuma conversa ainda" })).toBeVisible();

  const otherPage = await context.newPage();
  await otherPage.goto("/");
  await expect(otherPage).toHaveURL("/");
  await expect(otherPage.getByRole("heading", { name: "Nenhuma conversa ainda" })).toBeVisible();
});
