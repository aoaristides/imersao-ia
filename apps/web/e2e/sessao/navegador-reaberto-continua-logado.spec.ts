import { expect, test } from "../fixtures";

test("um navegador reaberto com os cookies guardados continua logado", async ({
  loggedInPage,
  browser,
  person,
}) => {
  const storedState = await loggedInPage.context().storageState();
  const reopened = await browser.newContext({ storageState: storedState });
  const page = await reopened.newPage();

  await page.goto("/");

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("img", { name: person.name })).toBeVisible();
  await reopened.close();
});
