import { expect, test } from "../canais-publicos/fixtures";
import { insertChannel } from "../support/database";

test("o Canal privado fica em ordem alfabética junto dos públicos, com o cadeado", async ({
  loggedInPage: page,
  person,
  createChannel,
}) => {
  const first = await createChannel({ nameSuffix: "aaa" });
  const second = await insertChannel({ memberIds: [person.id], nameSuffix: "bbb", kind: "private_channel" });
  const third = await createChannel({ nameSuffix: "ccc" });

  await page.goto(`/conversas/${first.id}`);

  const sidebar = page.getByRole("complementary", { name: "Workspace" });
  await expect(sidebar.getByRole("link", { name: /^e2e-/ })).toHaveText([first.name, second.name, third.name]);
  await expect(sidebar.getByRole("link", { name: first.name }).locator("svg.lucide-hash")).toBeVisible();
  await expect(sidebar.getByRole("link", { name: second.name }).locator("svg.lucide-lock")).toBeVisible();
  await expect(sidebar.getByRole("link", { name: second.name }).locator("svg.lucide-hash")).toHaveCount(0);
  await expect(sidebar.getByRole("link", { name: third.name }).locator("svg.lucide-hash")).toBeVisible();
});
