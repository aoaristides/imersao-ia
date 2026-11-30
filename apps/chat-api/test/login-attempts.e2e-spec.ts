import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { agingRoutes } from './support/aging-routes.js';
import { authRoutes } from './support/auth-routes.js';
import { createTestApp } from './support/create-test-app.js';
import { uniqueEmail } from './support/unique-email.js';

const MINUTE_IN_MS = 60 * 1000;

describe('Limite de tentativas de login', () => {
  let app: INestApplication;
  let routes: ReturnType<typeof authRoutes>;
  let aging: ReturnType<typeof agingRoutes>;

  beforeAll(async () => {
    app = await createTestApp();
    routes = authRoutes(app);
    aging = agingRoutes(app);
  });

  afterAll(async () => {
    await app.close();
  });

  function login(email: string, password: string) {
    return request(app.getHttpServer())
      .post('/v1/sessions')
      .send({ email, password });
  }

  describe('contagem e bloqueio', () => {
    it('responde 401 nas 5 primeiras falhas e 429 na 6ª, mesmo com a senha certa', async () => {
      const person = await routes.createPerson();
      await routes.failLogin(person.email, 5);

      const response = await login(person.email, person.password);

      expect(response.status).toBe(429);
      expect(response.body.code).toBe('too_many_login_attempts');
    });

    it('bloqueia também o e-mail sem conta, com a mesma resposta', async () => {
      const email = uniqueEmail();
      await routes.failLogin(email, 5);

      const response = await login(email, 'senha-errada');

      expect(response.status).toBe(429);
      expect(response.body.code).toBe('too_many_login_attempts');
    });

    it('não conta entrada inválida: responde 400 e não grava tentativas', async () => {
      const email = uniqueEmail();

      const responses = [];
      for (let attempt = 0; attempt < 6; attempt++) {
        responses.push(await login(email, ''));
      }

      expect(responses.map((response) => response.status)).toEqual(
        Array(6).fill(400),
      );
      expect(await aging.findLoginAttempts(email)).toBeNull();
    });

    it('recomeça a contagem em 1 quando a falha vem depois de vencida a janela', async () => {
      const email = uniqueEmail();
      await routes.failLogin(email, 4);
      await aging.ageLoginAttempts(email, {
        firstFailedAt: new Date(Date.now() - 16 * MINUTE_IN_MS),
      });

      const response = await login(email, 'senha-errada');

      expect(response.status).toBe(401);
      expect((await aging.findLoginAttempts(email))?.failedCount).toBe(1);
    });
  });

  describe('durante o bloqueio', () => {
    it('responde 429 com Retry-After entre 1 e 900 segundos', async () => {
      const person = await routes.createPerson();
      await routes.failLogin(person.email, 5);

      const response = await login(person.email, person.password);

      const retryAfter = Number(response.headers['retry-after']);
      expect(response.status).toBe(429);
      expect(retryAfter).toBeGreaterThanOrEqual(1);
      expect(retryAfter).toBeLessThanOrEqual(900);
    });

    it('não conta nem estende o bloqueio com as tentativas seguintes', async () => {
      const person = await routes.createPerson();
      await routes.failLogin(person.email, 5);
      const before = await aging.findLoginAttempts(person.email);

      await login(person.email, 'senha-errada');
      await login(person.email, person.password);
      await login(person.email, 'senha-errada');

      expect(await aging.findLoginAttempts(person.email)).toEqual(before);
    });

    it('gera um log warn sem o e-mail completo nem a senha', async () => {
      const person = await routes.createPerson();
      await routes.failLogin(person.email, 5);
      const warn = vi.spyOn(Logger.prototype, 'warn');

      await login(person.email, person.password);

      const logged = warn.mock.calls.map((call) => String(call[0])).join(' ');
      warn.mockRestore();
      expect(logged).toContain('Tentativa de login bloqueada');
      expect(logged).not.toContain(person.email);
      expect(logged).not.toContain(person.password);
    });

    it('responde 201 com a senha certa depois que o bloqueio vence', async () => {
      const person = await routes.createPerson();
      await routes.failLogin(person.email, 5);
      await aging.ageLoginAttempts(person.email, {
        blockedUntil: new Date(Date.now() - 1000),
      });

      const response = await login(person.email, person.password);

      expect(response.status).toBe(201);
    });
  });

  describe('login certo e concorrência', () => {
    it('responde 201 e apaga a contagem com a senha certa depois de 4 falhas', async () => {
      const person = await routes.createPerson();
      await routes.failLogin(person.email, 4);

      const response = await login(person.email, person.password);

      expect(response.status).toBe(201);
      expect(await aging.findLoginAttempts(person.email)).toBeNull();
    });

    it('conta as duas falhas que chegam ao mesmo tempo', async () => {
      const email = uniqueEmail();

      await Promise.all([
        login(email, 'senha-errada'),
        login(email, 'senha-errada'),
      ]);

      expect((await aging.findLoginAttempts(email))?.failedCount).toBe(2);
    });

    it('verifica no máximo 5 senhas numa rajada de 10 falhas simultâneas e bloqueia o e-mail', async () => {
      const person = await routes.createPerson();

      const responses = await Promise.all(
        Array.from({ length: 10 }, () => login(person.email, 'senha-errada')),
      );

      const statuses = responses
        .map((response) => response.status)
        .sort((a, b) => a - b);
      expect(statuses).toEqual([...Array(5).fill(401), ...Array(5).fill(429)]);
      expect(
        (await aging.findLoginAttempts(person.email))?.blockedUntil,
      ).not.toBeNull();
    });
  });
});
