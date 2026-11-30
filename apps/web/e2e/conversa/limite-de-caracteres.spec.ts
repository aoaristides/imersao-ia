import { expect, test } from "../fixtures";

test("acima do limite, mostra quantos caracteres passaram, desabilita o botão e o Enter não envia", async ({
  loggedInPage: page,
  publicChannel: channel,
}) => {
  await page.goto(`/conversas/${channel.id}`);
  const box = page.getByRole("textbox", { name: `Mensagem para #${channel.name}` });
  const send = page.getByRole("button", { name: "Enviar mensagem" });
  const messages = page.getByRole("region", { name: `Mensagens de #${channel.name}` });

  await box.fill("a".repeat(4012));
  await box.press("Enter");

  await expect(page.getByText("12 caracteres acima do limite")).toBeVisible();
  await expect(send).toBeDisabled();
  await expect(messages.getByRole("listitem")).toHaveCount(0);
  await expect(box).not.toBeEmpty();

  await box.fill("a".repeat(4001));
  await expect(page.getByText("1 caractere acima do limite")).toBeVisible();

  await box.fill("a".repeat(4000));
  await expect(page.getByText(/acima do limite/)).toHaveCount(0);
  await expect(send).toBeEnabled();
});

test("o limite conta emojis como um caractere", async ({ loggedInPage: page, publicChannel: channel }) => {
  await page.goto(`/conversas/${channel.id}`);
  const box = page.getByRole("textbox", { name: `Mensagem para #${channel.name}` });
  const send = page.getByRole("button", { name: "Enviar mensagem" });

  await box.fill("😀".repeat(4000));

  await expect(page.getByText(/acima do limite/)).toHaveCount(0);
  await expect(send).toBeEnabled();

  await box.fill("😀".repeat(4001));

  await expect(page.getByText("1 caractere acima do limite")).toBeVisible();
  await expect(send).toBeDisabled();
});

test("com a caixa vazia ou só com espaços, o botão fica desabilitado e o Enter não envia", async ({
  loggedInPage: page,
  publicChannel: channel,
}) => {
  await page.goto(`/conversas/${channel.id}`);
  const box = page.getByRole("textbox", { name: `Mensagem para #${channel.name}` });
  const messages = page.getByRole("region", { name: `Mensagens de #${channel.name}` });

  await expect(page.getByRole("button", { name: "Enviar mensagem" })).toBeDisabled();
  await box.fill("   ");
  await box.press("Enter");

  await expect(page.getByRole("button", { name: "Enviar mensagem" })).toBeDisabled();
  await expect(messages.getByRole("listitem")).toHaveCount(0);
});
