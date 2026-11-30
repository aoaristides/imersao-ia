import { expect, test } from "../fixtures";

test("o endereço http(s) abre em outra aba, e a marcação HTML aparece como texto", async ({
  loggedInPage: page,
  person,
  publicChannel: channel,
  seedMessages,
}) => {
  await page.context().route("https://exemplo.test/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>Página de destino</h1>" }),
  );
  const markup = '<b>negrito</b> <img src="x" onerror="alert(1)">';
  const now = Date.now();
  await seedMessages(channel.id, [
    { authorId: person.id, body: "Veja https://exemplo.test/pagina.", at: new Date(now - 4 * 60_000) },
    { authorId: person.id, body: markup, at: new Date(now - 3 * 60_000) },
    { authorId: person.id, body: "javascript:alert(1) e www.exemplo.test", at: new Date(now - 2 * 60_000) },
  ]);

  await page.goto(`/conversas/${channel.id}`);

  const messages = page.getByRole("region", { name: `Mensagens de #${channel.name}` });
  await expect(messages.getByRole("listitem")).toHaveCount(3);
  const link = messages.getByRole("link", { name: "https://exemplo.test/pagina" });
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  const popupPromise = page.context().waitForEvent("page");
  await link.click();
  const popup = await popupPromise;
  await expect(popup).toHaveURL("https://exemplo.test/pagina");
  await popup.close();

  await expect(messages.getByText(markup)).toBeVisible();
  await expect(messages.locator("b, img")).toHaveCount(0);
  await expect(messages.getByRole("link")).toHaveCount(1);
});
