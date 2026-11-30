import { randomUUID } from "node:crypto";
import { createChannelWithoutMember } from "../support/database";
import { expect, test } from "../fixtures";

test("com o cookie de uma Conversa que não é da Pessoa, a Home abre o primeiro Canal da lista", async ({
  loggedInPage: page,
  createChannel,
}) => {
  const first = await createChannel({ nameSuffix: "a" });
  const foreign = await createChannelWithoutMember();
  await page.context().addCookies([
    { name: "fc_last_conversation", value: foreign.id, url: "http://localhost:3000" },
  ]);

  await page.goto("/");

  await expect(page).toHaveURL(`/conversas/${first.id}`);
});

test("com o cookie de uma Conversa que não existe, a Home abre o primeiro Canal da lista", async ({
  loggedInPage: page,
  createChannel,
}) => {
  const first = await createChannel({ nameSuffix: "a" });
  await page.context().addCookies([
    { name: "fc_last_conversation", value: randomUUID(), url: "http://localhost:3000" },
  ]);

  await page.goto("/");

  await expect(page).toHaveURL(`/conversas/${first.id}`);
});
