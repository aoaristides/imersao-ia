import { expect, test } from "../fixtures";

test("o menu do avatar abre pelo teclado e pelo mouse, mostra o nome e só o item Sair, e Esc devolve o foco", async ({
  loggedInPage: page,
  person,
}) => {
  const trigger = page.getByRole("button", { name: `Menu de ${person.name}` });

  await trigger.focus();
  await page.keyboard.press("Enter");

  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await expect(menu.getByText(person.name)).toBeVisible();
  await expect(menu.getByRole("menuitem")).toHaveCount(1);
  await expect(menu.getByRole("menuitem", { name: "Sair do Full Cycle" })).toBeVisible();

  await page.keyboard.press("Escape");

  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();

  await expect(menu).toBeVisible();
});
