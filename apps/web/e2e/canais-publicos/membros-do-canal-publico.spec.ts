import { expect, test } from "./fixtures";

test("no Canal público não há Adicionar pessoas", async ({
  loggedInPage: page,
  publicChannel: channel,
  gotoConnected,
}) => {
  await gotoConnected(page, `/conversas/${channel.id}`);

  await page.getByRole("button", { name: "Membros: 1" }).click();

  const dialog = page.getByRole("dialog", { name: `Membros de #${channel.name}` });
  await expect(dialog.getByRole("list", { name: "Membros" }).getByRole("listitem")).toHaveText(/Ana Souza \(você\)/);
  await expect(dialog.getByRole("button", { name: "Adicionar pessoas" })).toHaveCount(0);
});
