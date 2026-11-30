import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ClsService } from 'nestjs-cls';
import { DataSource } from 'typeorm';
import { ConversationsService } from '../../src/conversations/conversations.service.js';
import { uniqueChannelName } from './unique-channel-name.js';
import { uuidV7At } from './uuid-v7-at.js';

export interface TestChannel {
  id: string;
  name: string;
}

export interface SeedMessage {
  authorId: string;
  body: string;
  /** Instante da Mensagem; vira o `id` UUID v7 e o `created_at`. */
  at?: Date;
}

/**
 * Atalhos de preparação de Canais e Mensagens. O Canal público inclui todas as Pessoas que já
 * existem no banco de testes: crie as Pessoas do teste antes do Canal.
 */
export function conversationRoutes(app: INestApplication) {
  const dataSource = app.get(DataSource);

  return {
    /** Cria o Canal pelo service, com nome único. Falha sozinho se o service recusar. */
    async createChannel(
      overrides: { name?: string; topic?: string } = {},
    ): Promise<TestChannel> {
      const name = overrides.name ?? uniqueChannelName();
      const { conversation } = await app
        .get(ClsService)
        .run(() =>
          app
            .get(ConversationsService)
            .createPublicChannel(name, overrides.topic),
        );
      return { id: conversation.id, name };
    },

    /** Apaga a participação da Pessoa no Canal, direto no banco. */
    async removeMember(channelId: string, personId: string): Promise<void> {
      await dataSource.query(
        'DELETE FROM conversation_members WHERE conversation_id = $1 AND person_id = $2',
        [channelId, personId],
      );
    },

    /** Grava Mensagens direto no banco, nos instantes pedidos; devolve os ids na ordem dada. */
    async insertMessages(
      channelId: string,
      messages: SeedMessage[],
    ): Promise<string[]> {
      const ids: string[] = [];
      for (const message of messages) {
        const at = message.at ?? new Date();
        const id = uuidV7At(at);
        await dataSource.query(
          `INSERT INTO messages (id, conversation_id, author_id, client_id, body, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $6)`,
          [id, channelId, message.authorId, randomUUID(), message.body, at],
        );
        ids.push(id);
      }
      return ids;
    },
  };
}
