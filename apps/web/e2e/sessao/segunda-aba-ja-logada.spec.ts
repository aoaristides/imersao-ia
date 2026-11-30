import { expect, test } from "../fixtures";

test("uma segunda aba do mesmo navegador já abre logada", async ({ loggedInPage, person }) => {
  const secondTab = await loggedInPage.context().newPage();

  await secondTab.goto("/");

  await expect(secondTab).toHaveURL("/");
  await expect(secondTab.getByRole("img", { name: person.name })).toBeVisible();
});
