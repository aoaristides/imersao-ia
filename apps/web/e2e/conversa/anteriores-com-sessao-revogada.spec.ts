import { expect, test } from "../fixtures";
import { deleteSessionsOf } from "../support/database";

test("pedir as anteriores com a Sessão revogada leva a Entrar com o endereço da Conversa", async ({
  loggedInPage: page,
  person,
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
  await gotoConnected(page, `/conversas/${channel.id}`);
  const region = page.getByRole("region", { name: `Mensagens de #${channel.name}` });
  await expect(region.getByText("mensagem 60", { exact: true })).toBeInViewport();
  await deleteSessionsOf(person.id);

  await region.evaluate((element) => {
    element.scrollTop = 0;
  });

  await expect(page).toHaveURL(`/entrar?para=${encodeURIComponent(`/conversas/${channel.id}`)}`);
});
