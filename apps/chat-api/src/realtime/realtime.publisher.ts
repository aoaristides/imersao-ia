import { Inject, Injectable, Logger } from '@nestjs/common';
import type { MessagePayload } from 'chat-events';
import { EventsStore } from './events.store.js';
import { RealtimeGateway } from './realtime.gateway.js';
import { personRoom } from './realtime.types.js';

/**
 * Publica os eventos da API nas salas `person:` dos Membros. Quem orquestra o envio chama aqui
 * depois da gravação. Cada Pessoa recebe o evento com o cursor dela, guardado no stream dela; como
 * emite por sala, a Pessoa com várias abas as atinge todas, a do autor inclusive.
 */
@Injectable()
export class RealtimePublisher {
  private readonly logger = new Logger(RealtimePublisher.name);

  constructor(
    @Inject(RealtimeGateway) private readonly gateway: RealtimeGateway,
    @Inject(EventsStore) private readonly events: EventsStore,
  ) {}

  /**
   * Guarda `message.created` no stream de cada Membro e emite para a sala dele, com o `event_id`
   * (o cursor). Com o Redis fora ou travado, emite para todos sem `event_id`, registra o erro e
   * marca os Membros: a reconexão seguinte de cada um responde `reset`.
   */
  async messageCreated(
    memberIds: string[],
    message: MessagePayload,
  ): Promise<void> {
    if (memberIds.length === 0) {
      return;
    }
    let cursors: string[];
    try {
      cursors = await this.events.append(memberIds, {
        type: 'message.created',
        message,
      });
    } catch (error) {
      this.logger.error(
        `Falha ao guardar message.created da Mensagem ${message.id} no Redis.`,
        error instanceof Error ? error.stack : String(error),
      );
      this.events.markLost(memberIds);
      this.gateway.server
        .to(memberIds.map((memberId) => personRoom(memberId)))
        .emit('message.created', { message });
      return;
    }
    memberIds.forEach((memberId, index) => {
      this.gateway.server
        .to(personRoom(memberId))
        .emit('message.created', { event_id: cursors[index], message });
    });
  }
}
