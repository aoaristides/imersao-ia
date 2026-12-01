import { createClient } from 'redis';

/**
 * Atalho do Redis dos testes (`TEST_REDIS_URL`) para o Arrange que simula o corte do stream da
 * Pessoa, sem esperar a retenção. Feche com `close()`.
 */
export async function testRedis() {
  const url = process.env.TEST_REDIS_URL;
  if (!url) {
    throw new Error('TEST_REDIS_URL não está definida no ambiente dos testes.');
  }
  const client = createClient({ url });
  await client.connect();

  return {
    /** Corta, de forma exata, as entradas do stream da Pessoa com id menor que `entryId`. */
    async trimBefore(personId: string, entryId: string): Promise<void> {
      await client.sendCommand([
        'XTRIM',
        `events:person:${personId}`,
        'MINID',
        entryId,
      ]);
    },

    async close(): Promise<void> {
      await client.close();
    },
  };
}
