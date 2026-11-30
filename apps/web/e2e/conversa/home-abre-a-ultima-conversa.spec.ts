import { expect, test } from "../fixtures";

test("abrir uma Conversa grava o cookie da última, e a Home volta a ela", async ({
  loggedInPage: page,
  createChannel,
}) => {
  await createChannel({ nameSuffix: "a" });
  const second = await createChannel({ nameSuffix: "b" });
  await page.goto(`/conversas/${second.id}`);
  await expect(page.getByRole("heading", { name: second.name, level: 1 })).toBeVisible();

  await expect
    .poll(async () => (await page.context().cookies()).find((c) => c.name === "fc_last_conversation")?.value)
    .toBe(second.id);
  const cookie = (await page.context().cookies()).find((c) => c.name === "fc_last_conversation")!;
  const daysToExpire = (cookie.expires - Date.now() / 1000) / 86400;
  expect(cookie).toMatchObject({ path: "/", sameSite: "Lax", httpOnly: false });
  expect(daysToExpire).toBeGreaterThan(399);
  expect(daysToExpire).toBeLessThanOrEqual(400);

  await page.goto("/");

  await expect(page).toHaveURL(`/conversas/${second.id}`);
});

test("na primeira visita, sem o cookie, a Home abre o primeiro Canal da lista", async ({
  loggedInPage: page,
  createChannel,
}) => {
  const first = await createChannel({ nameSuffix: "a" });
  await createChannel({ nameSuffix: "b" });
  await page.context().clearCookies({ name: "fc_last_conversation" });

  await page.goto("/");

  await expect(page).toHaveURL(`/conversas/${first.id}`);
});
