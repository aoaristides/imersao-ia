import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "../fixtures";

test("a Conversa não tem violações de acessibilidade", async ({
  loggedInPage: page,
  person,
  publicChannel: channel,
  seedMessages,
}) => {
  await seedMessages(channel.id, [
    { authorId: person.id, body: "Bom dia, time.", at: new Date("2026-11-09T11:40:00Z") },
  ]);
  await page.goto(`/conversas/${channel.id}`);
  await expect(page.getByText("Bom dia, time.")).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();

  expect(results.violations).toEqual([]);
});
