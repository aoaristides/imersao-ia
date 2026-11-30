import { expect, test } from "../fixtures";

test("voltar e avançar do navegador trocam de Canal", async ({
  loggedInPage: page,
  createChannel,
}) => {
  const first = await createChannel({ nameSuffix: "a" });
  const second = await createChannel({ nameSuffix: "b" });
  await page.goto(`/conversas/${first.id}`);
  await page
    .getByRole("complementary", { name: "Workspace" })
    .getByRole("link", { name: second.name })
    .click();
  await expect(page.getByRole("heading", { name: second.name, level: 1 })).toBeVisible();

  await page.goBack();

  await expect(page).toHaveURL(`/conversas/${first.id}`);
  await expect(page.getByRole("heading", { name: first.name, level: 1 })).toBeVisible();

  await page.goForward();

  await expect(page).toHaveURL(`/conversas/${second.id}`);
  await expect(page.getByRole("heading", { name: second.name, level: 1 })).toBeVisible();
});
