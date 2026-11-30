import { expect, test } from "@playwright/test";

test("seed", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("Full Cycle Chat");
  await expect(page.getByRole("heading", { name: "Full Cycle Chat" })).toBeVisible();
});
