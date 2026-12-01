import { randomUUID } from "node:crypto";
import { deleteChannelsCreatedBy } from "../support/database";
import { createChannelThroughDialog } from "./criar-pela-tela";
import { expect, test } from "./fixtures";

test("o Canal que a limpeza apagou no banco, na barra lateral aberta, abre como Conversa não encontrada", async ({
  loggedInPage: creatorPage,
  person,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  gotoConnected,
}) => {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
  const otherPage = await signInInNewContext(secondPerson);
  await gotoConnected(otherPage, `/conversas/${channel.id}`);
  await createChannelThroughDialog(creatorPage, `E2E Apagado ${suffix}`);
  const removedLink = otherPage.getByRole("complementary", { name: "Workspace" }).getByRole("link", {
    name: `e2e-apagado-${suffix}`,
  });
  await expect(removedLink).toBeVisible();
  await deleteChannelsCreatedBy(person.id);

  await removedLink.click();

  await expect(otherPage.getByRole("heading", { name: "Conversa não encontrada" })).toBeVisible();
  await expect(otherPage.getByRole("complementary", { name: "Workspace" })).toBeVisible();
});
