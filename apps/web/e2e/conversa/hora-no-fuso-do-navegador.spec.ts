import { expect, test } from "../fixtures";

test.use({ timezoneId: "Asia/Tokyo" });

test("grava o fuso do navegador e mostra a hora das Mensagens nele, sem aviso de hidratação", async ({
  loggedInPage: page,
  person,
  publicChannel: channel,
  seedMessages,
}) => {
  const warnings: string[] = [];
  page.on("console", (message) => {
    if (/hydrat/i.test(message.text())) {
      warnings.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    if (/hydrat/i.test(error.message)) {
      warnings.push(error.message);
    }
  });
  await seedMessages(channel.id, [
    { authorId: person.id, body: "Bom dia, time.", at: new Date("2026-11-09T17:10:00Z") },
  ]);

  await page.goto(`/conversas/${channel.id}`);

  const item = page.getByRole("region", { name: `Mensagens de #${channel.name}` }).getByRole("listitem");
  // 17:10 UTC é 02:10 do dia seguinte em Tóquio; antes do cookie, o servidor usa o fuso padrão (14:10).
  await expect(item).toContainText("02:10");
  await expect(item).toContainText("10 de novembro");
  const cookies = await page.context().cookies();
  expect(cookies.find((cookie) => cookie.name === "fc_tz")?.value).toBe("Asia%2FTokyo");
  expect(warnings).toEqual([]);
});
