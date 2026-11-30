import { expect, test } from "../fixtures";

test("um Canal sem Mensagens mostra só o começo do Canal, com o Tópico", async ({
  loggedInPage: page,
  publicChannel: channel,
}) => {
  await page.goto(`/conversas/${channel.id}`);

  const region = page.getByRole("region", { name: `Mensagens de #${channel.name}` });
  await expect(region.getByRole("heading", { name: `Este é o começo do canal #${channel.name}` })).toBeVisible();
  await expect(region.getByText(channel.topic)).toBeVisible();
  await expect(region.getByRole("listitem")).toHaveCount(0);
  await expect(region.getByRole("button", { name: "Carregar mensagens anteriores" })).toHaveCount(0);
});
