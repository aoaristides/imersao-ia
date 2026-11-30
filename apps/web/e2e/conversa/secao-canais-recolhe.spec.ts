import { expect, test } from "../fixtures";

test("a seção Canais recolhe e expande pelo clique e pelo teclado", async ({
  loggedInPage: page,
  createChannel,
}) => {
  const channel = await createChannel();
  await page.goto(`/conversas/${channel.id}`);
  const sidebar = page.getByRole("complementary", { name: "Workspace" });
  const title = sidebar.getByRole("button", { name: "Canais" });
  const link = sidebar.getByRole("link", { name: channel.name });

  await expect(title).toHaveAttribute("aria-expanded", "true");
  await expect(link).toBeVisible();

  await title.click();

  await expect(title).toHaveAttribute("aria-expanded", "false");
  await expect(link).toBeHidden();

  await title.click();

  await expect(title).toHaveAttribute("aria-expanded", "true");
  await expect(link).toBeVisible();

  await title.focus();
  await page.keyboard.press("Enter");

  await expect(title).toHaveAttribute("aria-expanded", "false");
  await expect(link).toBeHidden();

  await page.keyboard.press("Enter");

  await expect(title).toHaveAttribute("aria-expanded", "true");
  await expect(link).toBeVisible();
});
