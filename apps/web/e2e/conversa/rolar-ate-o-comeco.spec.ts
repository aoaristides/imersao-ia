import { expect, test } from "../fixtures";

test("rolar até o topo carrega as anteriores sem mover a Mensagem visível, até o começo do Canal", async ({
  loggedInPage: page,
  person,
  publicChannel: channel,
  seedMessages,
}) => {
  const start = Date.now() - 24 * 3_600_000;
  await seedMessages(
    channel.id,
    Array.from({ length: 120 }, (_, index) => ({
      authorId: person.id,
      body: `mensagem ${index + 1}`,
      at: new Date(start + index * 1000),
    })),
  );
  await page.goto(`/conversas/${channel.id}`);
  const region = page.getByRole("region", { name: `Mensagens de #${channel.name}` });
  const text = (body: string) => region.getByText(body, { exact: true });
  await expect(text("mensagem 120")).toBeInViewport();
  await expect(text("mensagem 70")).toHaveCount(0);

  const olderPage = page.waitForResponse(
    (response) =>
      response.url().includes(`/api/conversations/${channel.id}/messages?before=`) &&
      response.status() === 200,
  );
  // Rola ao topo e mede, no mesmo instante, onde a segunda Mensagem da página está na tela (a primeira muda de forma ao ganhar vizinhas).
  const topBefore = await region.evaluate((element) => {
    element.scrollTop = 0;
    const item = [...element.querySelectorAll("li")].find((li) => li.textContent?.includes("mensagem 72"));
    return item!.getBoundingClientRect().top;
  });
  await olderPage;

  await expect(text("mensagem 70")).toBeAttached();
  await expect(region.getByRole("listitem")).toHaveCount(100);
  // Carregar as anteriores não é Mensagem nova: a pílula não aparece.
  await expect(page.getByRole("button", { name: "Novas mensagens" })).toHaveCount(0);
  const topAfter = await text("mensagem 72").evaluate((element) => element.closest("li")!.getBoundingClientRect().top);
  expect(Math.abs(topAfter - topBefore)).toBeLessThanOrEqual(2);

  await region.evaluate((element) => {
    element.scrollTop = 0;
  });

  await expect(text("mensagem 1")).toBeAttached();
  await expect(region.getByRole("listitem")).toHaveCount(120);
  await expect(region.getByRole("heading", { name: `Este é o começo do canal #${channel.name}` })).toBeVisible();
  await expect(region.getByText(channel.topic)).toBeVisible();
  await expect(region.getByRole("button", { name: "Carregar mensagens anteriores" })).toHaveCount(0);
});
