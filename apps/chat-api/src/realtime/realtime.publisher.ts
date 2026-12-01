import { Inject, Injectable } from '@nestjs/common';
import type { MessagePayload } from 'chat-events';
import { RealtimeGateway } from './realtime.gateway.js';
import { personRoom } from './realtime.types.js';

/**
 * Publica os eventos da API nas salas `person:` dos Membros. Quem orquestra o envio chama aqui
 * depois da gravação; como emite por sala, a Pessoa com várias abas as atinge todas, a do autor
 * inclusive.
 */
@Injectable()
export class RealtimePublisher {
  constructor(
    @Inject(RealtimeGateway) private readonly gateway: RealtimeGateway,
  ) {}

  /** Emite `message.created` uma vez para cada socket dos Membros, sem `event_id` (sem Redis). */
  messageCreated(memberIds: string[], message: MessagePayload): void {
    if (memberIds.length === 0) {
      return;
    }
    this.gateway.server
      .to(memberIds.map((memberId) => personRoom(memberId)))
      .emit('message.created', { message });
  }
}
