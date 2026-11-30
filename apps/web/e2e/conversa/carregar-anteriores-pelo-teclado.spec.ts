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
  for (let presses = 0; presses < 5 && !(await link.evaluate((el) => el === document.activeElement)); presses++) {
    await page.keyboard.press("Tab");
  }
  await expect(link).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(region.getByText("mensagem 1", { exact: true })).toBeAttached();
  await expect(region.getByRole("listitem")).toHaveCount(60);
});
