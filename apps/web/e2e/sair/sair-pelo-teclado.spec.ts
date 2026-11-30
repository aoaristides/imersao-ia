import { expect, test } from "../fixtures";
import { countSessionsOf } from "../support/database";
import { SESSION_COOKIE_NAME } from "../support/test-person";

test("sai só pelo teclado: apaga a Sessão e o cookie e vai para Entrar", async ({
  loggedInPage: page,
  person,
}) => {
  const trigger = page.getByRole("button", { name: `Menu de ${person.name}` });
  for (let presses = 0; presses < 10 && !(await trigger.evaluate((el) => el === document.activeElement)); presses++) {
    await page.keyboard.press("Tab");
  }
  await expect(trigger).toBeFocused();

  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/entrar$/);
  const cookies = await page.context().cookies();
  expect(cookies.map((cookie) => cookie.name)).not.toContain(SESSION_COOKIE_NAME);
  expect(await countSessionsOf(person.id)).toBe(0);
});
