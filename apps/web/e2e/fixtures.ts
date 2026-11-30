import { test as base, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { type ChannelRow, insertChannel, insertMessages, insertPerson, type SeedMessage } from "./support/database";
import { TEST_PASSWORD, TEST_PASSWORD_HASH, TEST_PERSON_NAME } from "./support/test-person";

export type TestPerson = { id: string; email: string; password: string; name: string };

type Fixtures = {
  /** Uma Pessoa nova, gravada direto no banco `chat`, com e-mail único. */
  person: TestPerson;
  /** Uma página já logada: entra pelo formulário da tela Entrar, no único lugar que faz isso. */
  loggedInPage: Page;
  /** Um Canal público `e2e-`, criado direto no banco, só com a `person` como Membro. */
  publicChannel: ChannelRow;
  /** Cria outro Canal `e2e-`, com a `person` como Membro; o sufixo ordena os Canais por nome. */
  createChannel: (options?: { nameSuffix?: string; topic?: string }) => Promise<ChannelRow>;
  /** Grava Mensagens num Canal, direto no banco, nos instantes pedidos. */
  seedMessages: (channelId: string, messages: SeedMessage[]) => Promise<void>;
  /** Cria outra Pessoa de teste, que não entra em nenhum Canal. */
  createOtherPerson: (name: string) => Promise<{ id: string; name: string }>;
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

  createChannel: async ({ person }, provide) => {
    await provide((options = {}) => insertChannel({ memberIds: [person.id], ...options }));
  },

  publicChannel: async ({ createChannel }, provide) => {
    await provide(await createChannel());
  },

  seedMessages: async ({}, provide) => {
    await provide(insertMessages);
  },

  createOtherPerson: async ({}, provide) => {
    await provide(insertPerson);
  },

  loggedInPage: async ({ page, person }, provide) => {
    await page.goto("/entrar");
    await page.getByLabel("E-mail").fill(person.email);
    await page.getByLabel("Senha").fill(person.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    // Sem Canais, a Home fica em `/`; com Canais, ela abre o primeiro.
    await page.waitForURL((url) => url.pathname === "/" || url.pathname.startsWith("/conversas/"));
    await provide(page);
  },
});

export { expect };
