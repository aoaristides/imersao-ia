import { expect, test } from "../fixtures";

test("a barra lateral lista os Canais em ordem alfabética e abre um pelo clique", async ({
  loggedInPage: page,
  createChannel,
}) => {
  const second = await createChannel({ nameSuffix: "b" });
  const first = await createChannel({ nameSuffix: "a" });
  await page.goto("/");
  // A Home redireciona para o primeiro Canal depois do `loading.tsx`.
  await expect(page).toHaveURL(`/conversas/${first.id}`);
  const sidebar = page.getByRole("complementary", { name: "Workspace" });

  await expect(sidebar.getByRole("button", { name: "Canais" })).toBeVisible();
  const links = sidebar.getByRole("link");
  await expect(links).toHaveText([first.name, second.name]);
  await expect(sidebar.getByRole("button", { name: "Adicionar canal" })).toBeVisible();
  await expect(sidebar.getByText("Mensagens diretas")).toHaveCount(0);
  await expect(sidebar.getByText("Agentes")).toHaveCount(0);

  await sidebar.getByRole("link", { name: second.name }).click();

  await expect(page).toHaveURL(`/conversas/${second.id}`);
  await expect(page.getByRole("heading", { name: second.name, level: 1 })).toBeVisible();
});
