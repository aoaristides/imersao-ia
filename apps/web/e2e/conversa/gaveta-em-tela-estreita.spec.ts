import { expect, test } from "../fixtures";

test.describe("abaixo de md (767 de largura)", () => {
  test.use({ viewport: { width: 767, height: 900 } });

  test("o Rail e a barra lateral viram uma gaveta que abre pelo botão e fecha pelo Esc, pelo clique fora e ao escolher um Canal", async ({
    loggedInPage: page,
    createChannel,
  }) => {
    const first = await createChannel({ nameSuffix: "a" });
    const second = await createChannel({ nameSuffix: "b" });
    await page.goto(`/conversas/${first.id}`);
    const openButton = page.getByRole("button", { name: "Abrir navegação" });
    const drawer = page.getByRole("dialog", { name: "Navegação" });

    await expect(page.getByRole("heading", { name: first.name, level: 1 })).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Workspace" })).toBeHidden();
    await expect(page.getByRole("navigation", { name: "Seções" })).toBeHidden();
    await expect(openButton).toBeVisible();

    await openButton.click();

    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("navigation", { name: "Seções" })).toBeVisible();
    await expect(drawer.getByRole("link", { name: first.name })).toBeVisible();
    await expect(drawer.getByRole("link", { name: second.name })).toBeVisible();

    await page.keyboard.press("Escape");

    await expect(drawer).toBeHidden();
    await expect(openButton).toBeFocused();

    await openButton.click();
    await expect(drawer).toBeVisible();
    await page.mouse.click(740, 450);

    await expect(drawer).toBeHidden();

    await openButton.click();
    await drawer.getByRole("link", { name: second.name }).click();

    await expect(page).toHaveURL(`/conversas/${second.id}`);
    await expect(drawer).toBeHidden();
    await expect(page.getByRole("heading", { name: second.name, level: 1 })).toBeVisible();
  });
});

test("em 1440 de largura o botão não aparece, e o Rail e a barra lateral ficam no shell", async ({
  loggedInPage: page,
  publicChannel: channel,
}) => {
  await page.goto(`/conversas/${channel.id}`);

  await expect(page.getByRole("heading", { name: channel.name, level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Abrir navegação" })).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Seções" })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Workspace" })).toBeVisible();
});
