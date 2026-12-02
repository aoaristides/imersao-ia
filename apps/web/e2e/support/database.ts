import { randomUUID } from "node:crypto";
import pg from "pg";
import { TEST_PASSWORD, TEST_PASSWORD_HASH } from "./test-person";
import { uuidV7At } from "./uuid-v7";

/** Abre uma conexão com o banco `chat`, roda a função e fecha. */
async function withChatDatabase<T>(run: (client: pg.Client) => Promise<T>): Promise<T> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL não está definida no ambiente dos testes.");
  }
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

/** Apaga as Sessões da Pessoa direto no banco: simula quem opera a instalação revogando. */
export function deleteSessionsOf(personId: string): Promise<void> {
  return withChatDatabase(async (client) => {
    await client.query("DELETE FROM sessions WHERE person_id = $1", [personId]);
  });
}

/** Quantas Sessões a Pessoa tem no banco. */
export function countSessionsOf(personId: string): Promise<number> {
  return withChatDatabase(async (client) => {
    const result = await client.query<{ total: string }>(
      "SELECT count(*) AS total FROM sessions WHERE person_id = $1",
      [personId],
    );
    return Number(result.rows[0].total);
  });
}

export type ChannelRow = { id: string; name: string; topic: string };

/**
 * Cria um Canal público direto no banco `chat`, com nome `e2e-` e só as participações das Pessoas
 * passadas (LLD, "Ambiente de desenvolvimento": a Pessoa de teste não entra nos Canais dos outros).
 */
export function insertChannel(options: {
  memberIds: string[];
  nameSuffix?: string;
  topic?: string;
  /** O tipo do Canal; o padrão é o público. */
  kind?: "public_channel" | "private_channel";
}): Promise<ChannelRow> {
  const channel: ChannelRow = {
    id: randomUUID(),
    name: `e2e-${options.nameSuffix ?? "canal"}-${randomUUID().replaceAll("-", "").slice(0, 12)}`,
    topic: options.topic ?? "Conversas do time e avisos do dia a dia",
  };
  return withChatDatabase(async (client) => {
    await client.query(
      "INSERT INTO conversations (id, kind, name, topic) VALUES ($1, $2, $3, $4)",
      [channel.id, options.kind ?? "public_channel", channel.name, channel.topic],
    );
    for (const personId of options.memberIds) {
      await client.query(
        "INSERT INTO conversation_members (id, conversation_id, person_id) VALUES ($1, $2, $3)",
        [randomUUID(), channel.id, personId],
      );
    }
    return channel;
  });
}

export type SeedMessage = { authorId: string; body: string; at: Date };

/** Grava Mensagens direto no banco, nos instantes pedidos (o `id` UUID v7 e o `created_at`). */
export function insertMessages(conversationId: string, messages: SeedMessage[]): Promise<void> {
  return withChatDatabase(async (client) => {
    for (const message of messages) {
      await client.query(
        `INSERT INTO messages (id, conversation_id, author_id, client_id, body, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $6)`,
        [uuidV7At(message.at), conversationId, message.authorId, randomUUID(), message.body, message.at],
      );
    }
  });
}

/** Cria uma Pessoa de teste (autora de Mensagens de outro nome), direto no banco. */
export function insertPerson(
  name: string,
): Promise<{ id: string; name: string; email: string; password: string }> {
  const person = { id: randomUUID(), name, email: `e2e-${randomUUID()}@teste.local`, password: TEST_PASSWORD };
  return withChatDatabase(async (client) => {
    await client.query(
      "INSERT INTO people (id, email, name, password_hash) VALUES ($1, $2, $3, $4)",
      [person.id, person.email, name, TEST_PASSWORD_HASH],
    );
    return person;
  });
}

/** Cria um Canal público sem nenhuma participação: a Conversa de que ninguém do teste é Membro. */
export function createChannelWithoutMember(): Promise<ChannelRow> {
  return insertChannel({ memberIds: [], nameSuffix: "alheio" });
}

/** Quantos Canais existem com esse nome exato. */
export function countChannelsNamed(name: string): Promise<number> {
  return withChatDatabase(async (client) => {
    const result = await client.query<{ total: string }>(
      "SELECT count(*) AS total FROM conversations WHERE name = $1",
      [name],
    );
    return Number(result.rows[0].total);
  });
}

/** Os ids de quem é Membro do Canal de nome exato. */
export function memberIdsOfChannelNamed(name: string): Promise<string[]> {
  return withChatDatabase(async (client) => {
    const result = await client.query<{ person_id: string }>(
      `SELECT m.person_id FROM conversation_members m
         JOIN conversations c ON c.id = m.conversation_id
        WHERE c.name = $1`,
      [name],
    );
    return result.rows.map((row) => row.person_id);
  });
}

/**
 * Apaga os Canais criados pela Pessoa de teste pela tela (`created_by` é o id dela; as Mensagens e
 * as participações saem junto, por `ON DELETE CASCADE`). Criar um Canal público pela tela inclui
 * todas as Pessoas do banco, e este é o único jeito de elas saírem dele: nunca apaga em massa, só
 * o que a Pessoa de teste criou.
 */
export function deleteChannelsCreatedBy(personId: string): Promise<void> {
  return withChatDatabase(async (client) => {
    await client.query("DELETE FROM conversations WHERE created_by = $1", [personId]);
  });
}

/**
 * Apaga os Canais que os testes deixaram: os criados por uma Pessoa de teste (`e2e-%@teste.local`)
 * e os Canais `e2e-` (públicos ou privados) sem criador, que ficam assim quando a Pessoa de teste que os criou
 * é apagada (`ON DELETE SET NULL`). Nenhum outro DELETE: os Canais das Pessoas reais não casam.
 */
export function deleteLeftoverTestChannels(): Promise<void> {
  return withChatDatabase(async (client) => {
    await client.query(
      `DELETE FROM conversations
        WHERE created_by IN (SELECT id FROM people WHERE email LIKE 'e2e-%@teste.local')
           OR (kind IN ('public_channel', 'private_channel') AND created_by IS NULL AND name LIKE 'e2e-%')`,
    );
  });
}

/** Inclui a Pessoa como Membro de um Canal já criado, direto no banco. */
export function addMember(conversationId: string, personId: string): Promise<void> {
  return withChatDatabase(async (client) => {
    await client.query(
      "INSERT INTO conversation_members (id, conversation_id, person_id) VALUES ($1, $2, $3)",
      [randomUUID(), conversationId, personId],
    );
  });
}
