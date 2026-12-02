import { countChannelsNamed } from "../support/database";
import { expect, test } from "./fixtures";

const TOPIC = "Metas e prioridades do trimestre";

test("cria o Canal pelo teclado e cai nele", async ({ loggedInPage: page, typedName }) => {
  const action = page.getByRole("button", { name: "Adicionar canal" });
  await action.focus();

  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog", { name: "Criar canal" });
  const nameField = dialog.getByLabel("Nome");
  await expect(nameField).toBeFocused();
  await page.keyboard.type(typedName.typed);
  await expect(nameField).toHaveValue(typedName.normalized);
  await page.keyboard.press("Tab");
  await page.keyboard.type(TOPIC);
  await page.keyboard.press("Enter");

  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/conversas\/[0-9a-f-]{36}$/);
  const region = page.getByRole("region", { name: `Mensagens de #${typedName.normalized}` });
  await expect(
    region.getByRole("heading", { name: `Este é o começo do canal #${typedName.normalized}` }),
  ).toBeVisible();
  await expect(region.getByText(TOPIC)).toBeVisible();
  await expect(page.getByRole("textbox", { name: `Mensagem para #${typedName.normalized}` })).toBeFocused();
  await expect(page.getByRole("link", { name: typedName.normalized })).toBeVisible();
});

test("o nome digitado com maiúsculas e espaços aparece normalizado", async ({ loggedInPage: page }) => {
  await page.getByRole("button", { name: "Adicionar canal" }).click();
  const nameField = page.getByRole("dialog", { name: "Criar canal" }).getByLabel("Nome");

  await nameField.pressSequentially("Planejamento Q4!");

  await expect(nameField).toHaveValue("planejamento-q4");
});

test("o caractere recusado no meio do nome não move o cursor", async ({ loggedInPage: page }) => {
  await page.getByRole("button", { name: "Adicionar canal" }).click();
  const nameField = page.getByRole("dialog", { name: "Criar canal" }).getByLabel("Nome");
  await nameField.pressSequentially("abcd");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");

  await page.keyboard.type("!");
  await page.keyboard.type("X");

  await expect(nameField).toHaveValue("abxcd");
});

test("a tecla morta compõe o caractere sem a normalização cancelar a composição", async ({
  loggedInPage: page,
}) => {
  await page.getByRole("button", { name: "Adicionar canal" }).click();
  const nameField = page.getByRole("dialog", { name: "Criar canal" }).getByLabel("Nome");
  await nameField.focus();
  const cdp = await page.context().newCDPSession(page);

  // O acento morto (´) e depois o A maiúsculo, como no teclado ABNT do macOS.
  await cdp.send("Input.imeSetComposition", { text: "´", selectionStart: 1, selectionEnd: 1 });

  // Durante a composição o texto parcial fica como está: o ´ ainda não é um caractere do nome.
  await expect(nameField).toHaveValue("´");
  await cdp.send("Input.imeSetComposition", { text: "Á", selectionStart: 1, selectionEnd: 1 });
  await cdp.send("Input.insertText", { text: "Á" });

  await expect(nameField).toHaveValue("á");
});

test("mostra Enviando enquanto o Canal é criado", async ({ loggedInPage: page, typedName }) => {
  await page.route("**/*", async (route) => {
    if (route.request().headers()["next-action"]) {
      await new Promise((resolve) => setTimeout(resolve, 1_500));
    }
    await route.continue();
  });
  await page.getByRole("button", { name: "Adicionar canal" }).click();
  const dialog = page.getByRole("dialog", { name: "Criar canal" });
  await dialog.getByLabel("Nome").fill(typedName.typed);

  await dialog.getByRole("button", { name: "Criar canal" }).click();

  await expect(dialog.getByRole("button", { name: "Criar canal" })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Criar canal" })).toHaveAttribute("aria-busy", "true");
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/conversas\//);
});

test("Esc fecha sem criar e devolve o foco a Adicionar canal", async ({ loggedInPage: page, typedName }) => {
  const action = page.getByRole("button", { name: "Adicionar canal" });
  await action.click();
  const dialog = page.getByRole("dialog", { name: "Criar canal" });
  await dialog.getByLabel("Nome").fill(typedName.typed);

  await page.keyboard.press("Escape");

  await expect(dialog).toBeHidden();
  await expect(action).toBeFocused();
  await expect(page.getByRole("link", { name: typedName.normalized })).toHaveCount(0);
  expect(await countChannelsNamed(typedName.normalized)).toBe(0);
});

test("o nome repetido aparece no campo", async ({ loggedInPage: page, publicChannel: channel }) => {
  await page.getByRole("button", { name: "Adicionar canal" }).click();
  const dialog = page.getByRole("dialog", { name: "Criar canal" });
  const nameField = dialog.getByLabel("Nome");
  await nameField.fill(channel.name);

  await dialog.getByRole("button", { name: "Criar canal" }).click();

  await expect(dialog.getByText(`Já existe um canal chamado #${channel.name}.`)).toBeVisible();
  await expect(nameField).toHaveAttribute("aria-invalid", "true");
  await expect(dialog).toBeVisible();
});
