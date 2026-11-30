import type { INestApplication } from '@nestjs/common';
import { createHash } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { agingRoutes } from './support/aging-routes.js';
import { authRoutes } from './support/auth-routes.js';
import { createTestApp } from './support/create-test-app.js';
import { uniqueEmail } from './support/unique-email.js';

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const SESSION_TTL_DAYS = 30;

describe('Sessões', () => {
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

  describe('POST /v1/sessions', () => {
    it('responde 201 com o token e a Pessoa e grava só o hash do token', async () => {
      const person = await routes.createPerson();

      const response = await request(app.getHttpServer())
        .post('/v1/sessions')
        .send({ email: person.email, password: person.password });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        token: expect.any(String),
        person: { id: person.id, name: person.name, email: person.email },
      });
      const token = response.body.token as string;
      const rows: { token_hash: string }[] = await app
        .get(DataSource)
        .query('SELECT token_hash FROM sessions WHERE person_id = $1', [
          person.id,
        ]);
      expect(rows).toEqual([
        {
          token_hash: createHash('sha256').update(token).digest('hex'),
        },
      ]);
    });

    it('aceita o e-mail com maiúsculas e espaços nas pontas', async () => {
      const person = await routes.createPerson({
        email: `Ana-${uniqueEmail()}`,
      });

      const response = await request(app.getHttpServer())
        .post('/v1/sessions')
        .send({
          email: `  ${person.email.toUpperCase()} `,
          password: person.password,
        });

      expect(response.status).toBe(201);
      expect(response.body.person.id).toBe(person.id);
    });

    it('responde 401 invalid_credentials com o mesmo corpo para e-mail sem conta e senha errada', async () => {
      const person = await routes.createPerson();

      const unknownEmail = await request(app.getHttpServer())
        .post('/v1/sessions')
        .send({ email: uniqueEmail(), password: person.password });
      const wrongPassword = await request(app.getHttpServer())
        .post('/v1/sessions')
        .send({ email: person.email, password: 'senha-errada' });

      expect(unknownEmail.status).toBe(401);
      expect(wrongPassword.status).toBe(401);
      expect(unknownEmail.body.code).toBe('invalid_credentials');
      expect(wrongPassword.body).toEqual(unknownEmail.body);
    });

    const tooLongEmail = `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(58)}.com`;

    it.each([
      ['e-mail fora do formato', { email: 'sem-arroba', password: 'x' }],
      ['senha vazia', { email: 'ana@teste.local', password: '' }],
      ['e-mail com 255 caracteres', { email: tooLongEmail, password: 'x' }],
      [
        'senha com 257 caracteres',
        { email: 'ana@teste.local', password: 'a'.repeat(257) },
      ],
    ])(
      'responde 400 validation_failed para entrada inválida: %s',
      async (_caso, body) => {
        const response = await request(app.getHttpServer())
          .post('/v1/sessions')
          .send(body);

        expect(response.status).toBe(400);
        expect(response.body.code).toBe('validation_failed');
      },
    );
  });

  describe('DELETE /v1/sessions/current', () => {
    it('responde 204 e apaga só a Sessão apresentada', async () => {
      const person = await routes.createPerson();
      const first = await routes.login(person.email, person.password);
      const second = await routes.login(person.email, person.password);

      const response = await request(app.getHttpServer())
        .delete('/v1/sessions/current')
        .set('Cookie', routes.cookieFor(first.token));

      const firstAfter = await request(app.getHttpServer())
        .get('/v1/sessions/current')
        .set('Cookie', routes.cookieFor(first.token));
      const secondAfter = await request(app.getHttpServer())
        .get('/v1/sessions/current')
        .set('Cookie', routes.cookieFor(second.token));
      expect(response.status).toBe(204);
      expect(firstAfter.status).toBe(401);
      expect(secondAfter.status).toBe(200);
    });

    it('responde 401 unauthenticated ao sair sem Sessão', async () => {
      const response = await request(app.getHttpServer()).delete(
        '/v1/sessions/current',
      );

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('unauthenticated');
    });
  });

  describe('GET /v1/sessions/current', () => {
    it('responde 200 com a Pessoa da Sessão', async () => {
      const person = await routes.createPerson();
      const { token } = await routes.login(person.email, person.password);

      const response = await request(app.getHttpServer())
        .get('/v1/sessions/current')
        .set('Cookie', routes.cookieFor(token));

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        person: { id: person.id, name: person.name, email: person.email },
      });
    });

    it('renova a validade quando passou o intervalo de renovação', async () => {
      const person = await routes.createPerson();
      const { token } = await routes.login(person.email, person.password);
      await aging.ageSession(token, {
        lastUsedAt: new Date(Date.now() - 2 * DAY_IN_MS),
      });

      const response = await request(app.getHttpServer())
        .get('/v1/sessions/current')
        .set('Cookie', routes.cookieFor(token));

      const session = await aging.findSession(token);
      expect(response.status).toBe(200);
      expect(session!.expiresAt.getTime()).toBeCloseTo(
        Date.now() + SESSION_TTL_DAYS * DAY_IN_MS,
        -4,
      );
      expect(session!.lastUsedAt.getTime()).toBeCloseTo(Date.now(), -4);
    });

    it('não renova antes do intervalo de renovação', async () => {
      const person = await routes.createPerson();
      const { token } = await routes.login(person.email, person.password);
      const before = await aging.findSession(token);

      await request(app.getHttpServer())
        .get('/v1/sessions/current')
        .set('Cookie', routes.cookieFor(token))
        .expect(200);

      expect(await aging.findSession(token)).toEqual(before);
    });

    it('responde 401 e apaga a Sessão vencida', async () => {
      const person = await routes.createPerson();
      const { token } = await routes.login(person.email, person.password);
      await aging.ageSession(token, { expiresAt: new Date(Date.now() - 1000) });

      const response = await request(app.getHttpServer())
        .get('/v1/sessions/current')
        .set('Cookie', routes.cookieFor(token));

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('unauthenticated');
      expect(await aging.findSession(token)).toBeNull();
    });

    it('responde 401 unauthenticated sem cookie', async () => {
      const response = await request(app.getHttpServer()).get(
        '/v1/sessions/current',
      );

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('unauthenticated');
    });

    it('responde 401 unauthenticated com token desconhecido', async () => {
      const response = await request(app.getHttpServer())
        .get('/v1/sessions/current')
        .set('Cookie', routes.cookieFor('token-que-ninguem-criou'));

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('unauthenticated');
    });
  });
});
