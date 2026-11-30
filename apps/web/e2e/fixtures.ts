import { test as base, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { TEST_PASSWORD, TEST_PASSWORD_HASH, TEST_PERSON_NAME } from "./support/test-person";

export type TestPerson = { id: string; email: string; password: string; name: string };

type Fixtures = {
  /** Uma Pessoa nova, gravada direto no banco `chat`, com e-mail único. */
  person: TestPerson;
  /** Uma página já logada: entra pelo formulário da tela Entrar, no único lugar que faz isso. */
  loggedInPage: Page;
};

export const test = base.extend<Fixtures>({
  person: async ({}, provide) => {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("DATABASE_URL não está definida no ambiente dos testes.");
    }
    const person: TestPerson = {
      id: randomUUID(),
      email: `e2e-${randomUUID()}@teste.local`,
      password: TEST_PASSWORD,
      name: TEST_PERSON_NAME,
    };

    const client = new pg.Client({ connectionString: databaseUrl });
    await client.connect();
    try {
      await client.query(
        "INSERT INTO people (id, email, name, password_hash) VALUES ($1, $2, $3, $4)",
        [person.id, person.email, person.name, TEST_PASSWORD_HASH],
      );
    } finally {
      await client.end();
    }

    // As Pessoas de teste ficam no banco (LLD, "Ambiente de desenvolvimento").
    await provide(person);
  },

  loggedInPage: async ({ page, person }, provide) => {
    await page.goto("/entrar");
    await page.getByLabel("E-mail").fill(person.email);
    await page.getByLabel("Senha").fill(person.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL("/");
    await provide(page);
  },
});

export { expect };
