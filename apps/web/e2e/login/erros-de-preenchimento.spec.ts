import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";

const INVALID_EMAIL = "Informe um e-mail válido, como nome@empresa.com.";
const EMPTY_PASSWORD = "Informe sua senha.";

/** Conta os envios do formulário: o Server Action é um POST para a própria `/entrar`. */
function countLoginPosts(page: Page): () => number {
  let count = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && new URL(request.url()).pathname === "/entrar") {
      count += 1;
    }
  });
  return () => count;
}

test("com e-mail e senha vazios, mostra as duas mensagens e não envia", async ({ page }) => {
  const loginPosts = countLoginPosts(page);
  await page.goto("/entrar");

  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page.getByText(INVALID_EMAIL)).toBeVisible();
  await expect(page.getByText(EMPTY_PASSWORD)).toBeVisible();
  await expect(page).toHaveURL(/\/entrar$/);
  expect(loginPosts()).toBe(0);
});

test("com o e-mail fora do formato, mostra só a mensagem do e-mail e não envia", async ({
  page,
}) => {
  const loginPosts = countLoginPosts(page);
  await page.goto("/entrar");

  await page.getByLabel("E-mail").fill("ana-sem-arroba");
  await page.getByLabel("Senha").fill("qualquer-senha");
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page.getByText(INVALID_EMAIL)).toBeVisible();
  await expect(page.getByText(EMPTY_PASSWORD)).toHaveCount(0);
  expect(loginPosts()).toBe(0);
});

test("com a senha vazia, o foco vai para a Senha e o campo aponta para a mensagem", async ({
  page,
  person,
}) => {
  await page.goto("/entrar");

  await page.getByLabel("E-mail").fill(person.email);
  await page.getByRole("button", { name: "Entrar" }).click();

  const password = page.getByLabel("Senha");
  await expect(password).toBeFocused();
  await expect(password).toHaveAttribute("aria-invalid", "true");
  const message = page.getByText(EMPTY_PASSWORD);
  const messageId = await message.getAttribute("id");
  expect(messageId).toBeTruthy();
  await expect(password).toHaveAttribute("aria-describedby", messageId!);
  await expect(page.getByLabel("E-mail")).not.toHaveAttribute("aria-invalid", "true");
});

test("com os dois campos vazios, o foco vai para o E-mail e os dois apontam para a mensagem", async ({
  page,
}) => {
  await page.goto("/entrar");
  await page.getByLabel("Senha").focus();

  await page.getByRole("button", { name: "Entrar" }).click();

  const email = page.getByLabel("E-mail");
  await expect(email).toBeFocused();
  await expect(email).toHaveAttribute("aria-invalid", "true");
  const emailMessageId = await page.getByText(INVALID_EMAIL).getAttribute("id");
  expect(emailMessageId).toBeTruthy();
  await expect(email).toHaveAttribute("aria-describedby", emailMessageId!);
  await expect(page.getByLabel("Senha")).toHaveAttribute("aria-invalid", "true");
});

test("as mensagens somem no envio seguinte que passa na validação", async ({ page, person }) => {
  const loginPosts = countLoginPosts(page);
  await page.goto("/entrar");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText(INVALID_EMAIL)).toBeVisible();

  await page.getByLabel("E-mail").fill(person.email);
  await page.getByLabel("Senha").fill(person.password);
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page).toHaveURL("/");
  expect(loginPosts()).toBeGreaterThan(0);
});
