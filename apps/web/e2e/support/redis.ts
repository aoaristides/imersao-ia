import { createClient } from "redis";

/**
 * Apaga a época dos eventos por Pessoa no Redis de desenvolvimento (spec da F03, "Decisões de
 * teste"): todo cursor antigo vira "perdido", como se o Redis tivesse perdido os dados. Só a chave
 * da época: os streams e o resto ficam.
 */
export async function deleteEventsEpoch(): Promise<void> {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    throw new Error("REDIS_URL não está definida no ambiente dos testes.");
  }
  const client = createClient({ url: redisUrl });
  await client.connect();
  try {
    await client.del("events:epoch");
  } finally {
    await client.close();
  }
}
