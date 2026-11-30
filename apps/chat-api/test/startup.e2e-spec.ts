import { spawnSync } from 'node:child_process';

describe('Subida da API', () => {
  it('a API não sobe sem DATABASE_URL e diz o nome da variável', () => {
    const env: NodeJS.ProcessEnv = { ...process.env, PORT: '0' };
    delete env.DATABASE_URL;

    const result = spawnSync(
      process.execPath,
      ['--import', 'tsx', 'src/main.ts'],
      { env, encoding: 'utf8', timeout: 60_000 },
    );

    expect(result.signal).toBeNull();
    expect(result.status).toBeGreaterThan(0);
    expect(result.stderr).toContain('DATABASE_URL');
  });
});
