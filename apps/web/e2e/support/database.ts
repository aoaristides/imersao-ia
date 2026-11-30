import pg from "pg";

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
