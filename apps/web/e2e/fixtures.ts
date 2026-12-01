import { test as base, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import pg from "pg";
import {
  addMember,
  type ChannelRow,
  insertChannel,
  insertMessages,
  insertPerson,
  type SeedMessage,
} from "./support/database";
import { TEST_PASSWORD, TEST_PASSWORD_HASH, TEST_PERSON_NAME } from "./support/test-person";

/** O nome da segunda Pessoa de teste, diferente do da primeira para os testes distinguirem as duas. */
const SECOND_PERSON_NAME = "Bruno Lima";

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
  /** Uma segunda Pessoa de teste, Membro do mesmo `publicChannel` da `person`. */
  secondPerson: TestPerson;
  /** Abre um contexto novo do navegador (cookies próprios), entra com a Pessoa e devolve a página. */
  signInInNewContext: (person: TestPerson) => Promise<Page>;
  /**
   * Abre o endereço e espera o WebSocket conectar e, numa Conversa, as requisições pendentes
   * (como a releitura da página mais recente que o `sync` dispara) terminarem. Os testes que
   * revogam a Sessão depois de um `goto` o usam: sem a espera, o handshake ou essa leitura
   * poderiam levar a aba a "Entrar" antes do passo que o teste quer provar.
   */
  gotoConnected: (page: Page, path: string) => Promise<void>;
};

/** Grava uma Pessoa de teste direto no banco `chat`, com e-mail único e a senha de teste. */
async function insertTestPerson(name: string = TEST_PERSON_NAME): Promise<TestPerson> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL não está definida no ambiente dos testes.");
  }
  const person: TestPerson = {
    id: randomUUID(),
    email: `e2e-${randomUUID()}@teste.local`,
    password: TEST_PASSWORD,
    name,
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
  return person;
}

/**
 * Espera a aba conectar e, numa Conversa, as leituras pendentes terminarem. O `sync` com `reset`
 * de toda conexão faz a Conversa reler a página mais recente do histórico (`GET
 * /api/conversations/<id>/messages`), e só se a leitura acontece, pois o `sync` pode chegar antes
 * de a Conversa assinar. Um teste que revoga a Sessão antes dessa leitura a faz responder 401 e
 * leva a aba a "Entrar" por conta própria, atropelando o passo seguinte. O WebSocket não conta
 * para o `networkidle`, então a espera cobre só as requisições HTTP.
 */
async function waitForConnectedAndIdle(page: Page): Promise<void> {
  await expect(page.locator("[data-realtime]")).toHaveAttribute("data-realtime", "connected");
  if (new URL(page.url()).pathname.startsWith("/conversas/")) {
    await page.waitForLoadState("networkidle");
  }
}

/**
 * Entra pelo formulário da tela Entrar e espera a primeira tela logada, já com o WebSocket
 * conectado e as leituras da Conversa terminadas: um handshake ou uma leitura que chega depois de
 * o teste revogar a Sessão leva a aba a "Entrar" por conta própria e atropelaria a navegação do
 * teste.
 */
async function signIn(page: Page, person: TestPerson): Promise<void> {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(person.email);
  await page.getByLabel("Senha").fill(person.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  // Sem Canais, a Home fica em `/`; com Canais, ela abre o primeiro.
  await page.waitForURL((url) => url.pathname === "/" || url.pathname.startsWith("/conversas/"));
  await waitForConnectedAndIdle(page);
}

export const test = base.extend<Fixtures>({
  // As Pessoas de teste ficam no banco (LLD, "Ambiente de desenvolvimento").
  person: async ({}, provide) => {
    await provide(await insertTestPerson());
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

  secondPerson: async ({ publicChannel }, provide) => {
    const secondPerson = await insertTestPerson(SECOND_PERSON_NAME);
    await addMember(publicChannel.id, secondPerson.id);
    await provide(secondPerson);
  },

  signInInNewContext: async ({ browser, baseURL, timezoneId }, provide) => {
    const contexts: { close: () => Promise<void> }[] = [];
    await provide(async (person) => {
      const context = await browser.newContext({ baseURL, timezoneId });
      contexts.push(context);
      const page = await context.newPage();
      await signIn(page, person);
      return page;
    });
    await Promise.all(contexts.map((context) => context.close()));
  },

  gotoConnected: async ({}, provide) => {
    await provide(async (page, path) => {
      await page.goto(path);
      await waitForConnectedAndIdle(page);
    });
  },

  loggedInPage: async ({ page, person }, provide) => {
    await signIn(page, person);
    await provide(page);
  },
});

export { expect };
