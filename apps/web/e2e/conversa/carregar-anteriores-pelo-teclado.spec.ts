import { expect, test } from "../fixtures";

test("o link Carregar mensagens anteriores é alcançado pelo teclado e a área de rolagem rola pelas teclas", async ({
  loggedInPage: page,
  person,
  publicChannel: channel,
  seedMessages,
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
  await page.goto(`/conversas/${channel.id}`);
  const region = page.getByRole("region", { name: `Mensagens de #${channel.name}` });
  await expect(region.getByText("mensagem 60", { exact: true })).toBeInViewport();
  const scrollBefore = await region.evaluate((element) => element.scrollTop);

  await region.focus();
  await page.keyboard.press("PageUp");

  await expect.poll(() => region.evaluate((element) => element.scrollTop)).toBeLessThan(scrollBefore);

  const link = region.getByRole("button", { name: "Carregar mensagens anteriores" });
  // Focar o link o traz ao topo, e o sentinela pode carregar as anteriores, tirando o link da tela,
  // antes de o teste olhar o foco: por isso o foco no link é registrado quando acontece. O que o
  // teste prova é que o teclado chega ao link, e que as anteriores entram.
  await page.evaluate(() => {
    const flags = window as unknown as { reachedLink?: boolean };
    flags.reachedLink = false;
    document.addEventListener("focusin", (event) => {
      if ((event.target as HTMLElement | null)?.textContent === "Carregar mensagens anteriores") {
        flags.reachedLink = true;
      }
    });
  });
  const hasReachedLink = () =>
    page.evaluate(() => (window as unknown as { reachedLink?: boolean }).reachedLink === true);
  let reachedLink = false;
  for (let presses = 0; presses < 5 && !reachedLink; presses++) {
    await page.keyboard.press("Tab");
    reachedLink = await hasReachedLink();
  }
  expect(reachedLink).toBe(true);
  if (await link.count()) {
    await page.keyboard.press("Enter");
  }

  await expect(region.getByText("mensagem 1", { exact: true })).toBeAttached();
  await expect(region.getByRole("listitem")).toHaveCount(60);
});
