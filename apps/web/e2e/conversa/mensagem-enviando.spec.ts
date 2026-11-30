import { expect, test } from "../fixtures";

test("a Mensagem aparece como enviando no fim da lista, compacta, e vira a gravada no mesmo lugar", async ({
  loggedInPage: page,
  person,
  publicChannel: channel,
  seedMessages,
}) => {
  await seedMessages(channel.id, [
    { authorId: person.id, body: "Mensagem anterior.", at: new Date(Date.now() - 60_000) },
  ]);
  await page.goto(`/conversas/${channel.id}`);
  const items = page
    .getByRole("region", { name: `Mensagens de #${channel.name}` })
    .getByRole("listitem");
  await expect(items).toHaveCount(1);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(`**/conversas/${channel.id}`, async (route) => {
    if (route.request().method() === "POST") {
      await gate;
    }
    await route.continue();
  });

  const box = page.getByRole("textbox", { name: `Mensagem para #${channel.name}` });
  await box.fill("Enviada logo depois.");
  await box.press("Enter");

  const sending = items.nth(1);
  await expect(sending).toContainText("Enviada logo depois.");
  await expect(sending).toContainText("Enviando…");
  await expect(sending.locator("div").first()).toHaveCSS("opacity", "0.6");
  await expect(sending.getByRole("img")).toHaveCount(0);
  const before = await sending.boundingBox();

  release();

  await expect(sending).not.toContainText("Enviando…");
  await expect(sending.locator("div").first()).toHaveCSS("opacity", "1");
  await expect(items).toHaveCount(2);
  const after = await sending.boundingBox();
  expect(Math.abs(after!.y - before!.y)).toBeLessThanOrEqual(2);
});
