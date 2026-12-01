import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { authRoutes } from './support/auth-routes.js';
import { createTestApp } from './support/create-test-app.js';
import { membershipRoutes } from './support/membership-routes.js';

describe('Busca de Pessoas', () => {
  let app: INestApplication;
  let auth: ReturnType<typeof authRoutes>;
  let memberships: ReturnType<typeof membershipRoutes>;

  beforeAll(async () => {
    app = await createTestApp();
    auth = authRoutes(app);
    memberships = membershipRoutes(app);
  });

  afterAll(async () => {
    await app.close();
  });

  /** Marca única nos nomes, para a busca achar só as Pessoas do próprio teste. */
  function uniqueTag(): string {
    return `t${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  }

  function search(cookie: string, query: Record<string, string>) {
    return request(app.getHttpServer())
      .get('/v1/people')
      .query(query)
      .set('Cookie', cookie);
  }

  async function searcherWithChannel() {
    const searcher = await memberships.signIn({ name: 'Quem Busca' });
    const channel = await memberships.createPrivateChannel(searcher.cookie);
    return { ...searcher, channel };
  }

  function namesOf(response: request.Response): string[] {
    return (response.body.people as { name: string }[]).map(
      (person) => person.name,
    );
  }

  it('acha o nome sem diferenciar acentos e maiúsculas', async () => {
    const { cookie, channel } = await searcherWithChannel();
    const tag = uniqueTag();
    await auth.createPerson({ name: `${tag} Élida Rocha` });
    await auth.createPerson({ name: `${tag} Elias Prado` });

    const response = await search(cookie, {
      q: `${tag.toUpperCase()} ELI`,
      not_member_of: channel.id,
    });

    expect(response.status).toBe(200);
    expect(namesOf(response)).toEqual([
      `${tag} Elias Prado`,
      `${tag} Élida Rocha`,
    ]);
  });

  it('acha o nome com acento digitando o acento', async () => {
    const { cookie, channel } = await searcherWithChannel();
    const tag = uniqueTag();
    await auth.createPerson({ name: `${tag} Élida Rocha` });
    await auth.createPerson({ name: `${tag} Elias Prado` });

    const response = await search(cookie, {
      q: `${tag} élida`,
      not_member_of: channel.id,
    });

    expect(namesOf(response)).toEqual([`${tag} Élida Rocha`]);
  });

  it('devolve só o id e o nome', async () => {
    const { cookie, channel } = await searcherWithChannel();
    const tag = uniqueTag();
    const person = await auth.createPerson({ name: `${tag} Élida Rocha` });

    const response = await search(cookie, {
      q: tag,
      not_member_of: channel.id,
    });

    expect(response.body.people).toEqual([
      { id: person.id, name: `${tag} Élida Rocha` },
    ]);
  });

  it('trata %, _ e \\ como literais', async () => {
    const { cookie, channel } = await searcherWithChannel();
    const tag = uniqueTag();
    await auth.createPerson({ name: `${tag} 50%_\\x` });
    await auth.createPerson({ name: `${tag} 50ZZx` });

    const response = await search(cookie, {
      q: `${tag} 50%_\\x`,
      not_member_of: channel.id,
    });

    expect(namesOf(response)).toEqual([`${tag} 50%_\\x`]);
  });

  it('deixa de fora os Membros da Conversa', async () => {
    const { cookie, channel } = await searcherWithChannel();
    const tag = uniqueTag();
    const member = await auth.createPerson({ name: `${tag} Já Membro` });
    await auth.createPerson({ name: `${tag} Ainda Não` });
    await memberships.addMembers(cookie, channel.id, [member.id]);

    const response = await search(cookie, {
      q: tag,
      not_member_of: channel.id,
    });

    expect(namesOf(response)).toEqual([`${tag} Ainda Não`]);
  });

  it('devolve até 20 em ordem alfabética', async () => {
    const { cookie, channel } = await searcherWithChannel();
    const tag = uniqueTag();
    const names = Array.from(
      { length: 21 },
      (_, index) => `${tag} Pessoa ${String(index + 1).padStart(2, '0')}`,
    );
    await Promise.all(names.map((name) => auth.createPerson({ name })));

    const response = await search(cookie, {
      q: tag,
      not_member_of: channel.id,
    });

    expect(namesOf(response)).toEqual(names.slice(0, 20));
  }, 30_000);

  it('com q vazio devolve as 20 primeiras em ordem alfabética', async () => {
    const { cookie, channel } = await searcherWithChannel();
    const tag = uniqueTag();
    // Nomes que começam com dígito vêm antes dos nomes com letra: o banco de testes é compartilhado
    // e guarda as Pessoas de outras rodadas, então as primeiras 20 são lidas dele, direto.
    await Promise.all(
      Array.from({ length: 21 }, (_, index) =>
        auth.createPerson({
          name: `0 ${tag} ${String(index + 1).padStart(2, '0')}`,
        }),
      ),
    );
    const firstTwenty = await app.get(DataSource).query<{ name: string }[]>(
      `SELECT name FROM people
          WHERE id NOT IN (SELECT person_id FROM conversation_members WHERE conversation_id = $1)
          ORDER BY name COLLATE "pt-BR-x-icu", id
          LIMIT 20`,
      [channel.id],
    );

    const response = await search(cookie, { not_member_of: channel.id });

    expect(response.status).toBe(200);
    expect(namesOf(response)).toEqual(firstTwenty.map((row) => row.name));
    expect(namesOf(response).every((name) => name.startsWith('0 '))).toBe(true);
  }, 30_000);

  it('corta os 20 pela ordem pt-BR, que não ignora espaço nem pontuação', async () => {
    const { cookie, channel } = await searcherWithChannel();
    const tag = uniqueTag();
    // 17 nomes antes de "ana" põem os 4 nomes seguintes na fronteira do corte: a ordem do pt-BR
    // é "ana zé", "ana-c", "anab", "anad" (a do `en_US` da libc, que ignora espaço e hífen, é
    // "anab", "ana-c", "anad", "ana zé" e cortaria outro nome).
    const fillers = Array.from(
      { length: 17 },
      (_, index) => `${tag} aa${String(index + 1).padStart(2, '0')}`,
    );
    const boundary = [
      `${tag} ana zé`,
      `${tag} ana-c`,
      `${tag} anab`,
      `${tag} anad`,
    ];
    await Promise.all(
      [...fillers, ...boundary].map((name) => auth.createPerson({ name })),
    );

    const response = await search(cookie, {
      q: tag,
      not_member_of: channel.id,
    });

    expect(namesOf(response)).toEqual([...fillers, ...boundary.slice(0, 3)]);
  }, 30_000);

  it('responde 404 para quem não é Membro', async () => {
    const owner = await searcherWithChannel();
    const outsider = await memberships.signIn();

    const response = await search(outsider.cookie, {
      q: 'a',
      not_member_of: owner.channel.id,
    });

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('conversation_not_found');
  });

  it('responde 400 sem not_member_of válido', async () => {
    const { cookie } = await searcherWithChannel();

    const response = await search(cookie, {
      q: 'a',
      not_member_of: 'nao-e-uuid',
    });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('validation_failed');
  });

  it('responde 400 sem o not_member_of', async () => {
    const { cookie } = await searcherWithChannel();

    const response = await search(cookie, { q: 'a' });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('validation_failed');
  });

  it('responde 401 sem Sessão', async () => {
    const response = await request(app.getHttpServer())
      .get('/v1/people')
      .query({ not_member_of: randomUUID() });

    expect(response.status).toBe(401);
  });
});
