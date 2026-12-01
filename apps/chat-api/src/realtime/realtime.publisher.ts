import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ConversationPayload, MessagePayload } from 'chat-events';
import { EventsStore } from './events.store.js';
import { RealtimeGateway } from './realtime.gateway.js';
import { personRoom } from './realtime.types.js';
import { emitStoredEvent, type StoredEvent } from './stored-event.js';

/** Um evento e a Pessoa que o recebe. */
interface Delivery {
  personId: string;
  event: StoredEvent;
}

/**
 * Publica os eventos da API nas salas `person:` dos Membros. Quem orquestra a gravação chama aqui
 * depois dela. Cada Pessoa recebe o evento com o cursor dela, guardado no stream dela; como emite
 * por sala, a Pessoa com várias abas as atinge todas, a do autor inclusive.
 */
@Injectable()
export class RealtimePublisher {
  private readonly logger = new Logger(RealtimePublisher.name);

  constructor(
    @Inject(RealtimeGateway) private readonly gateway: RealtimeGateway,
    @Inject(EventsStore) private readonly events: EventsStore,
  ) {}

  /** `message.created` para cada Membro da Conversa. */
  async messageCreated(
    memberIds: string[],
    message: MessagePayload,
  ): Promise<void> {
    const event: StoredEvent = { type: 'message.created', message };
    await this.publish(
      memberIds.map((personId) => ({ personId, event })),
      `message.created da Mensagem ${message.id}`,
    );
  }

  /**
   * `conversation.member_added` para cada Pessoa que entrou agora na Conversa. Cada uma recebe
   * `person_ids` só com ela: a aba só precisa saber se ela mesma entrou, e a lista inteira
   * gravaria o workspace todo no stream de cada Pessoa (spec da F04, "Tempo real"). Os Membros
   * que já estavam (`previousIds`, só na adição ao Canal) recebem `person_ids` das que entraram.
   */
  async memberAdded(
    conversation: ConversationPayload,
    joinedIds: string[],
    previousIds: string[] = [],
  ): Promise<void> {
    const toJoined: Delivery[] = joinedIds.map((personId) => ({
      personId,
      event: {
        type: 'conversation.member_added',
        conversation,
        person_ids: [personId],
      },
    }));
    const toPrevious: Delivery[] = previousIds.map((personId) => ({
      personId,
      event: {
        type: 'conversation.member_added',
        conversation,
        person_ids: joinedIds,
      },
    }));
    await this.publish(
      [...toJoined, ...toPrevious],
      `conversation.member_added da Conversa ${conversation.id}`,
    );
  }

  /**
   * Guarda o evento no stream de cada Pessoa e emite para a sala dela, com o `event_id` (o
   * cursor). Com o Redis fora ou travado, emite sem `event_id`, registra o erro e marca as
   * Pessoas: a reconexão seguinte de cada uma responde `reset`.
   */
  private async publish(
    deliveries: Delivery[],
    description: string,
  ): Promise<void> {
    if (deliveries.length === 0) {
      return;
    }
    let cursors: (string | undefined)[];
    try {
      cursors = await this.events.appendEach(deliveries);
    } catch (error) {
      this.logger.error(
        `Falha ao guardar ${description} no Redis.`,
        error instanceof Error ? error.stack : String(error),
      );
      this.events.markLost(deliveries.map(({ personId }) => personId));
      cursors = deliveries.map(() => undefined);
    }
    deliveries.forEach(({ personId, event }, index) => {
      emitStoredEvent(
        this.gateway.server.to(personRoom(personId)),
        event,
        cursors[index],
      );
    });
  }
}
