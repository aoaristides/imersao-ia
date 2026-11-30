import { execFileSync } from 'node:child_process';
import { Client } from 'pg';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} não está definida no ambiente dos testes.`);
  }
  return value;
}

function quoteIdentifier(identifier: string): string {
  return `"${identifier.replaceAll('"', '""')}"`;
}

/**
 * Cria o chat_test quando falta (volume do Postgres anterior ao script de inicialização).
 * O papel chat não tem CREATEDB, por isso a conexão é a do superusuário local.
 */
async function ensureTestDatabase(
  adminUrl: string,
  testUrl: string,
): Promise<void> {
  const target = new URL(testUrl);
  const database = decodeURIComponent(target.pathname.slice(1));
  const owner = decodeURIComponent(target.username);

  const admin = new Client({ connectionString: adminUrl });
  await admin.connect();
  try {
    const { rowCount } = await admin.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [database],
    );
    if (rowCount) {
      return;
    }
    const db = quoteIdentifier(database);
    const role = quoteIdentifier(owner);
    await admin.query(`CREATE DATABASE ${db} OWNER ${role}`);
    await admin.query(`REVOKE CONNECT ON DATABASE ${db} FROM PUBLIC`);
    await admin.query(`GRANT CONNECT ON DATABASE ${db} TO ${role}`);
  } finally {
    await admin.end();
  }
}

export default async function setup(): Promise<void> {
  const testUrl = requireEnv('TEST_DATABASE_URL');
  await ensureTestDatabase(requireEnv('TEST_DATABASE_ADMIN_URL'), testUrl);

  // Processo filho: a CLI do TypeORM carrega os .ts das migrações pelo tsx, e não pelo Vitest.
  execFileSync('pnpm', ['migration:run'], {
    env: { ...process.env, DATABASE_URL: testUrl },
    stdio: 'inherit',
  });
}
