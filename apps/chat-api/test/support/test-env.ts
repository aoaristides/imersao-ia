// Roda em cada worker antes de a aplicação ser importada: os testes usam o chat_test.
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) {
  throw new Error(
    'TEST_DATABASE_URL não está definida no ambiente dos testes.',
  );
}
process.env.DATABASE_URL = testDatabaseUrl;

// Os testes usam outro banco lógico do Redis, para não misturar com o desenvolvimento.
const testRedisUrl = process.env.TEST_REDIS_URL;
if (!testRedisUrl) {
  throw new Error('TEST_REDIS_URL não está definida no ambiente dos testes.');
}
process.env.REDIS_URL = testRedisUrl;
