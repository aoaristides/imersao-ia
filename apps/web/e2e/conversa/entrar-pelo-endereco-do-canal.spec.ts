import { expect, test } from "../fixtures";

test("o endereço de um Canal sem Sessão leva a Entrar e, depois de entrar, volta para ele", async ({
  page,
  person,
  publicChannel: channel,
}) => {
  await page.goto(`/conversas/${channel.id}`);

  await expect(page).toHaveURL(`/entrar?para=${encodeURIComponent(`/conversas/${channel.id}`)}`);
  await page.getByLabel("E-mail").fill(person.email);
  await page.getByLabel("Senha").fill(person.password);
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page).toHaveURL(`/conversas/${channel.id}`);
  await expect(page.getByRole("heading", { name: channel.name, level: 1 })).toBeVisible();
});
