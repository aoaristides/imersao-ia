import { expect, test } from "../fixtures";

test("a linha do Canal aberto fica ativa e acompanha a troca de Canal e o voltar do navegador", async ({
  loggedInPage: page,
  createChannel,
}) => {
  const first = await createChannel({ nameSuffix: "a" });
  const second = await createChannel({ nameSuffix: "b" });
  await page.goto(`/conversas/${first.id}`);
  const sidebar = page.getByRole("complementary", { name: "Workspace" });
  const firstRow = sidebar.getByRole("link", { name: first.name });
  const secondRow = sidebar.getByRole("link", { name: second.name });

  await expect(firstRow).toHaveAttribute("aria-current", "page");
  await expect(secondRow).not.toHaveAttribute("aria-current", "page");

  await secondRow.click();

  await expect(page).toHaveURL(`/conversas/${second.id}`);
  await expect(secondRow).toHaveAttribute("aria-current", "page");
  await expect(firstRow).not.toHaveAttribute("aria-current", "page");

  await page.goBack();

  await expect(page).toHaveURL(`/conversas/${first.id}`);
  await expect(firstRow).toHaveAttribute("aria-current", "page");
  await expect(secondRow).not.toHaveAttribute("aria-current", "page");

  await page.goForward();

  await expect(secondRow).toHaveAttribute("aria-current", "page");
  await expect(firstRow).not.toHaveAttribute("aria-current", "page");
});
