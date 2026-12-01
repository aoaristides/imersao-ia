import { spawnSync } from 'node:child_process';

describe('Subida da API', () => {
  function startWithout(variable: string) {
    const env: NodeJS.ProcessEnv = { ...process.env, PORT: '0' };
    delete env[variable];

    return spawnSync(process.execPath, ['--import', 'tsx', 'src/main.ts'], {
      env,
      encoding: 'utf8',
      timeout: 60_000,
    });
  }

  it('a API não sobe sem DATABASE_URL e diz o nome da variável', () => {
    const result = startWithout('DATABASE_URL');

    expect(result.signal).toBeNull();
    expect(result.status).toBeGreaterThan(0);
    expect(result.stderr).toContain('DATABASE_URL');
  });

  it('a API não sobe sem REDIS_URL e diz o nome da variável', () => {
    const result = startWithout('REDIS_URL');

    expect(result.signal).toBeNull();
    expect(result.status).toBeGreaterThan(0);
    expect(result.stderr).toContain('REDIS_URL');
  });

  it('a API não sobe sem WEB_ORIGIN e diz o nome da variável', () => {
    const result = startWithout('WEB_ORIGIN');

    expect(result.signal).toBeNull();
    expect(result.status).toBeGreaterThan(0);
    expect(result.stderr).toContain('WEB_ORIGIN');
  });
});
