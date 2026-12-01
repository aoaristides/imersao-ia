import { expect, test } from "../canais-publicos/fixtures";
import { insertChannel } from "../support/database";

test("quem não é Membro não vê o Canal privado na barra lateral nem pelo endereço", async ({
  person,
  createOtherPerson,
  signInInNewContext,
}) => {
  const channel = await insertChannel({ memberIds: [person.id], nameSuffix: "diretoria", kind: "private_channel" });
  const outsider = await createOtherPerson("Caio Rocha");
  const page = await signInInNewContext(outsider);

  await expect(page.getByRole("button", { name: "Adicionar canal" })).toBeVisible();
  await expect(page.getByRole("link", { name: channel.name })).toHaveCount(0);
  await page.goto(`/conversas/${channel.id}`);

  await expect(page.getByRole("heading", { name: "Conversa não encontrada" })).toBeVisible();
  await expect(page.getByText(channel.name)).toHaveCount(0);
});
