import { expect, test } from "./fixtures";

test("seed", async ({ page, person }) => {
  await page.goto("/entrar");

  await expect(page.getByRole("heading", { name: "Entrar no Full Cycle" })).toBeVisible();
  await expect(page.getByLabel("E-mail")).toBeFocused();
  expect(person.email).toContain("@teste.local");
});
