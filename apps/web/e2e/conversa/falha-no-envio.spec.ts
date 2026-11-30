import { expect, test } from "../fixtures";

test("a falha mostra o aviso, e Tentar de novo grava uma Mensagem só", async ({
  loggedInPage: page,
  publicChannel: channel,
}) => {
  await page.goto(`/conversas/${channel.id}`);
  const box = page.getByRole("textbox", { name: `Mensagem para #${channel.name}` });
  const items = page
    .getByRole("region", { name: `Mensagens de #${channel.name}` })
    .getByRole("listitem");
  const endpoint = `**/conversas/${channel.id}`;
  await page.route(endpoint, (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );

  await box.fill("Texto que falha");
  await box.press("Enter");

  await expect(items).toHaveCount(1);
  await expect(items.first()).toContainText("Texto que falha");
  await expect(items.first()).toContainText("Não foi possível enviar.");
  await expect(items.first().getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  await expect(items.first().getByRole("button", { name: "Descartar" })).toBeVisible();

  await page.unroute(endpoint);
  await items.first().getByRole("button", { name: "Tentar de novo" }).click();

  await expect(items.first()).not.toContainText("Não foi possível enviar.");
  // Só recarrega depois de gravada: recarregar com o envio no ar o cancelaria.
  await expect(items.first()).not.toContainText("Enviando…");
  await expect(items).toHaveCount(1);
  await page.reload();
  await expect(items).toHaveCount(1);
  await expect(items.first()).toContainText("Texto que falha");
});

test("Descartar tira a Mensagem da lista, e recarregar tira as que falharam", async ({
  loggedInPage: page,
  publicChannel: channel,
}) => {
  await page.goto(`/conversas/${channel.id}`);
  const box = page.getByRole("textbox", { name: `Mensagem para #${channel.name}` });
  const items = page
    .getByRole("region", { name: `Mensagens de #${channel.name}` })
    .getByRole("listitem");
  await page.route(`**/conversas/${channel.id}`, (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );

  await box.fill("primeira que falha");
  await box.press("Enter");
  await box.fill("segunda que falha");
  await box.press("Enter");

  await expect(items.getByText("Não foi possível enviar.")).toHaveCount(2);
  await items.nth(0).getByRole("button", { name: "Descartar" }).click();

  await expect(items).toHaveCount(1);
  await expect(items.first()).toContainText("segunda que falha");

  await page.reload();

  await expect(items).toHaveCount(0);
});
