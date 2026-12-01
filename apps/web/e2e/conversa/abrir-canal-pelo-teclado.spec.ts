import { expect, test } from "../fixtures";

test("abre um Canal pelo teclado: foca o link da barra lateral e aperta Enter", async ({
  loggedInPage: page,
  createChannel,
}) => {
  const first = await createChannel({ nameSuffix: "a" });
  const second = await createChannel({ nameSuffix: "b" });
  await page.goto("/");
  // A Home redireciona para o primeiro Canal depois do `loading.tsx`: só se aperta Tab depois disso.
  await expect(page).toHaveURL(`/conversas/${first.id}`);
  const link = page.getByRole("complementary", { name: "Workspace" }).getByRole("link", {
    name: second.name,
  });

  await expect(async () => {
    await page.keyboard.press("Tab");
    await expect(link).toBeFocused({ timeout: 100 });
  }).toPass({ timeout: 10_000 });
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(`/conversas/${second.id}`);
  await expect(page.getByRole("heading", { name: second.name, level: 1 })).toBeVisible();
});
