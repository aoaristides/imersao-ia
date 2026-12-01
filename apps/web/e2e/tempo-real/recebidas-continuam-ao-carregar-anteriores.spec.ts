import { expect, test } from "../fixtures";

test("a Mensagem recebida continua na lista depois de carregar as anteriores", async ({
  loggedInPage: page,
  person,
  secondPerson,
  signInInNewContext,
  publicChannel: channel,
  seedMessages,
  gotoConnected,
}) => {
  const start = Date.now() - 24 * 3_600_000;
  await seedMessages(
    channel.id,
    Array.from({ length: 60 }, (_, index) => ({
      authorId: person.id,
      body: `mensagem ${index + 1}`,
      at: new Date(start + index * 1000),
    })),
  );
  const otherPage = await signInInNewContext(secondPerson);
  await gotoConnected(page, `/conversas/${channel.id}`);
  await gotoConnected(otherPage, `/conversas/${channel.id}`);
  const region = page.getByRole("region", { name: `Mensagens de #${channel.name}` });
  await expect(region.getByText("mensagem 60", { exact: true })).toBeAttached();
  await otherPage.getByRole("textbox", { name: `Mensagem para #${channel.name}` }).fill("Recebida pelo evento");
  await otherPage.getByRole("button", { name: "Enviar mensagem" }).click();
  await expect(region.getByText("Recebida pelo evento")).toBeAttached();

  // No topo da lista, o sentinela pede a página anterior.
  await region.evaluate((element) => {
    element.scrollTop = 0;
  });

  await expect(region.getByText("mensagem 1", { exact: true })).toBeAttached();
  await expect(region.getByRole("listitem")).toHaveCount(61);
  await expect(region.getByText("Recebida pelo evento")).toBeAttached();
});
