import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { authRoutes } from './auth-routes.js';
import { uniqueChannelName } from './unique-channel-name.js';

export interface PrivateChannel {
  id: string;
  name: string;
}

/**
 * Atalhos de preparação do Canal privado: criam e adicionam Membros pelas rotas e falham sozinhos
 * se a API não responder o esperado.
 */
export function membershipRoutes(app: INestApplication) {
  const auth = authRoutes(app);

  return {
    /** Cria uma Pessoa, entra e devolve ela com o cookie da Sessão. */
    async signIn(overrides: { name?: string } = {}) {
      const person = await auth.createPerson(overrides);
      const { token } = await auth.login(person.email, person.password);
      return { person, token, cookie: auth.cookieFor(token) };
    },

    /** Cria o Canal privado de quem tem o cookie. Falha sozinho se a rota não responder 201. */
    async createPrivateChannel(cookie: string): Promise<PrivateChannel> {
      const response = await request(app.getHttpServer())
        .post('/v1/conversations')
        .set('Cookie', cookie)
        .send({
          kind: 'private_channel',
          name: uniqueChannelName(),
          client_id: randomUUID(),
        })
        .expect(201);
      return response.body.conversation as PrivateChannel;
    },

    /** Adiciona as Pessoas ao Canal. Falha sozinho se a rota não responder 200. */
    async addMembers(
      cookie: string,
      channelId: string,
      personIds: string[],
    ): Promise<void> {
      await request(app.getHttpServer())
        .post(`/v1/conversations/${channelId}/members`)
        .set('Cookie', cookie)
        .send({ person_ids: personIds })
        .expect(200);
    },
  };
}
