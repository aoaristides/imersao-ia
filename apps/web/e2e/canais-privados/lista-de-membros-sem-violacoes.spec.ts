import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "../canais-publicos/fixtures";
import { insertChannel } from "../support/database";
import { uniqueTag } from "./criar-privado-pela-tela";

test("a lista de Membros do Canal privado não tem violações de acessibilidade", async ({
  loggedInPage: page,
  person,
  createOtherPerson,
  gotoConnected,
}) => {
  const first = await createOtherPerson(`Ágata ${uniqueTag()}`);
  const channel = await insertChannel({
    memberIds: [person.id, first.id],
    nameSuffix: "membros",
    kind: "private_channel",
  });
  await gotoConnected(page, `/conversas/${channel.id}`);
  await page.getByRole("button", { name: "Membros: 2" }).click();
  const dialog = page.getByRole("dialog", { name: `Membros de #${channel.name}` });
  await expect(dialog.getByRole("list", { name: "Membros" }).getByRole("listitem")).toHaveCount(2);

  const analysis = await new AxeBuilder({ page }).analyze();

  expect(analysis.violations).toEqual([]);
});
