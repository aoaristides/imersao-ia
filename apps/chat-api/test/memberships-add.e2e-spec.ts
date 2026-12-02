import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { authRoutes } from './support/auth-routes.js';
import { conversationRoutes } from './support/conversation-routes.js';
import { createTestApp } from './support/create-test-app.js';
import { membershipRoutes } from './support/membership-routes.js';

describe('Adicionar Pessoas ao Canal privado', () => {
  let app: INestApplication;
  let auth: ReturnType<typeof authRoutes>;
  let memberships: ReturnType<typeof membershipRoutes>;
  let dataSource: DataSource;

  beforeAll(async () => {
    app = await createTestApp();
    auth = authRoutes(app);
    memberships = membershipRoutes(app);
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  function add(cookie: string, channelId: string, body: unknown) {
    return request(app.getHttpServer())
      .post(`/v1/conversations/${channelId}/members`)
      .set('Cookie', cookie)
      .send(body as object);
  }

  async function memberIdsOf(channelId: string): Promise<string[]> {
    const rows = await dataSource.query<{ person_id: string }[]>(
      'SELECT person_id FROM conversation_members WHERE conversation_id = $1',
      [channelId],
    );
    return rows.map((row) => row.person_id);
  }

  async function ownerWithChannel() {
    const owner = await memberships.signIn();
    const channel = await memberships.createPrivateChannel(owner.cookie);
    return { ...owner, channel };
  }

  it('adiciona as Pessoas, que viram Membros, e devolve member_count', async () => {
    const owner = await ownerWithChannel();
    const first = await auth.createPerson();
    const second = await auth.createPerson();

    const response = await add(owner.cookie, owner.channel.id, {
      person_ids: [first.id, second.id],
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      added_person_ids: expect.arrayContaining([first.id, second.id]),
      member_count: 3,
    });
    expect(response.body.added_person_ids).toHaveLength(2);
    expect((await memberIdsOf(owner.channel.id)).sort()).toEqual(
      [owner.person.id, first.id, second.id].sort(),
    );
  });

  it('deixa quem já é Membro fora de added_person_ids', async () => {
    const owner = await ownerWithChannel();
    const already = await auth.createPerson();
    const fresh = await auth.createPerson();
    await memberships.addMembers(owner.cookie, owner.channel.id, [already.id]);

    const response = await add(owner.cookie, owner.channel.id, {
      person_ids: [already.id, fresh.id],
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      added_person_ids: [fresh.id],
      member_count: 3,
    });
  });

  it('um Membro adicionado também adiciona outras Pessoas', async () => {
    const owner = await ownerWithChannel();
    const added = await memberships.signIn();
    const third = await auth.createPerson();
    await memberships.addMembers(owner.cookie, owner.channel.id, [
      added.person.id,
    ]);

    const response = await add(added.cookie, owner.channel.id, {
      person_ids: [third.id],
    });

    expect(response.status).toBe(200);
    expect(response.body.added_person_ids).toEqual([third.id]);
  });

  it('responde 409 members_not_editable no Canal público', async () => {
    const member = await memberships.signIn();
    const other = await auth.createPerson();
    const publicChannel = await conversationRoutes(app).createChannel();

    const response = await add(member.cookie, publicChannel.id, {
      person_ids: [other.id],
    });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('members_not_editable');
  });

  it('responde 404 para quem não é Membro do Canal privado', async () => {
    const owner = await ownerWithChannel();
    const outsider = await memberships.signIn();
    const target = await auth.createPerson();

    const response = await add(outsider.cookie, owner.channel.id, {
      person_ids: [target.id],
    });

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('conversation_not_found');
    expect(await memberIdsOf(owner.channel.id)).toEqual([owner.person.id]);
  });

  it('responde 400 com person_ids vazio', async () => {
    const owner = await ownerWithChannel();

    const response = await add(owner.cookie, owner.channel.id, {
      person_ids: [],
    });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('validation_failed');
  });

  it('responde 400 com person_ids repetido', async () => {
    const owner = await ownerWithChannel();
    const person = await auth.createPerson();

    const response = await add(owner.cookie, owner.channel.id, {
      person_ids: [person.id, person.id],
    });

    expect(response.status).toBe(400);
    expect(await memberIdsOf(owner.channel.id)).toEqual([owner.person.id]);
  });

  it('responde 400 com mais de 100 ids', async () => {
    const owner = await ownerWithChannel();

    const response = await add(owner.cookie, owner.channel.id, {
      person_ids: Array.from({ length: 101 }, () => randomUUID()),
    });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('validation_failed');
  });

  it('responde 400 com um id que não é uuid', async () => {
    const owner = await ownerWithChannel();

    const response = await add(owner.cookie, owner.channel.id, {
      person_ids: ['nao-e-uuid'],
    });

    expect(response.status).toBe(400);
  });

  it('responde 400 sem gravar ninguém quando um id não é de Pessoa', async () => {
    const owner = await ownerWithChannel();
    const person = await auth.createPerson();

    const response = await add(owner.cookie, owner.channel.id, {
      person_ids: [person.id, randomUUID()],
    });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('validation_failed');
    expect(await memberIdsOf(owner.channel.id)).toEqual([owner.person.id]);
  });

  it('responde 401 sem Sessão', async () => {
    const response = await request(app.getHttpServer())
      .post(`/v1/conversations/${randomUUID()}/members`)
      .send({ person_ids: [randomUUID()] });

    expect(response.status).toBe(401);
  });

  it('dois pedidos simultâneos com a mesma Pessoa a adicionam uma vez só', async () => {
    const owner = await ownerWithChannel();
    const person = await auth.createPerson();

    const responses = await Promise.all([
      add(owner.cookie, owner.channel.id, { person_ids: [person.id] }),
      add(owner.cookie, owner.channel.id, { person_ids: [person.id] }),
    ]);

    const addedTotal = responses.flatMap(
      (response) => response.body.added_person_ids as string[],
    );
    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    expect(addedTotal).toEqual([person.id]);
    expect(await memberIdsOf(owner.channel.id)).toHaveLength(2);
  });
});
