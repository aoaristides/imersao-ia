import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import type { Env } from '../../src/config/env.schema.js';
import { PeopleService } from '../../src/people/people.service.js';
import type { LoginResult } from '../../src/sessions/sessions.service.js';
import { uniqueEmail } from './unique-email.js';

export interface TestPerson {
  id: string;
  email: string;
  name: string;
  password: string;
}

/** Atalhos de preparação dos testes: criam a Pessoa pelo service e entram pela rota. */
export function authRoutes(app: INestApplication) {
  const cookieName = app
    .get<ConfigService<Env, true>>(ConfigService)
    .get('SESSION_COOKIE_NAME', { infer: true });

  return {
    /** Cria uma Pessoa direto pelo service, com e-mail único e a senha dada. */
    async createPerson(
      overrides: Partial<Omit<TestPerson, 'id'>> = {},
    ): Promise<TestPerson> {
      const input = {
        email: overrides.email ?? uniqueEmail(),
        name: overrides.name ?? 'Ana Souza',
        password: overrides.password ?? 'senha-de-teste-123',
      };
      const person = await app.get(PeopleService).create(input);
      return { ...input, id: person.id, email: person.email };
    },

    /** Entra pela rota e devolve o token e a Pessoa. Falha sozinho se a rota não responder 201. */
    async login(email: string, password: string): Promise<LoginResult> {
      const response = await request(app.getHttpServer())
        .post('/v1/sessions')
        .send({ email, password })
        .expect(201);
      return response.body as LoginResult;
    },

    /** Erra a senha pela rota, `times` vezes seguidas. Falha sozinho se alguma não responder 401. */
    async failLogin(email: string, times = 1): Promise<void> {
      for (let attempt = 0; attempt < times; attempt++) {
        await request(app.getHttpServer())
          .post('/v1/sessions')
          .send({ email, password: 'senha-errada' })
          .expect(401);
      }
    },

    /** Valor do cabeçalho `Cookie` com o token da Sessão. */
    cookieFor(token: string): string {
      return `${cookieName}=${token}`;
    },
  };
}
