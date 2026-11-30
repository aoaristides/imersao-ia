import { expect, test } from "../fixtures";

test("a Home abre o primeiro Canal da lista, em ordem alfabética", async ({
  loggedInPage: page,
  createChannel,
}) => {
  await createChannel({ nameSuffix: "b" });
  const first = await createChannel({ nameSuffix: "a" });

  await page.goto("/");

  await expect(page).toHaveURL(`/conversas/${first.id}`);
  await expect(page.getByRole("heading", { name: first.name, level: 1 })).toBeVisible();
});
