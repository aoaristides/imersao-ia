import { expect, test } from "../fixtures";

test("se a carga das anteriores falha, as Mensagens ficam e o link tenta de novo", async ({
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
  await page.route("**/api/conversations/*/messages?before=*", (route) => route.abort());
  const failed = page.waitForEvent("requestfailed");

  await region.evaluate((element) => {
    element.scrollTop = 0;
  });
  await failed;

  const link = region.getByRole("button", { name: "Carregar mensagens anteriores" });
  await expect(link).toBeVisible();
  await expect(region.getByRole("listitem")).toHaveCount(50);

  await page.unroute("**/api/conversations/*/messages?before=*");
  await link.click();

  await expect(region.getByText("mensagem 1", { exact: true })).toBeAttached();
  await expect(region.getByRole("listitem")).toHaveCount(60);
});
