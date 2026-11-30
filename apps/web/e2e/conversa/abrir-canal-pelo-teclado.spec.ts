import { expect, test } from "../fixtures";

test("abre um Canal pelo teclado: foca o link da barra lateral e aperta Enter", async ({
  loggedInPage: page,
  createChannel,
}) => {
  await createChannel({ nameSuffix: "a" });
  const second = await createChannel({ nameSuffix: "b" });
  await page.goto("/");
  const link = page.getByRole("complementary", { name: "Workspace" }).getByRole("link", {
    name: second.name,
  });

  for (let presses = 0; presses < 20 && !(await link.evaluate((el) => el === document.activeElement)); presses++) {
    await page.keyboard.press("Tab");
  }
  await expect(link).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(`/conversas/${second.id}`);
  await expect(page.getByRole("heading", { name: second.name, level: 1 })).toBeVisible();
});
