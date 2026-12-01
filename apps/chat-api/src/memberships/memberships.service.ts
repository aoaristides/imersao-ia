import { Inject, Injectable, Logger } from '@nestjs/common';
import { toConversationResponse } from '../conversations/conversation.response.js';
import { ConversationsService } from '../conversations/conversations.service.js';
import { compareConversationNames } from '../conversations/name-order.js';
import { PeopleService } from '../people/people.service.js';
import { RealtimePublisher } from '../realtime/realtime.publisher.js';
import { PEOPLE_SEARCH_LIMIT } from './membership-values.js';

/** Uma Pessoa na busca: só o necessário para escolher, sem e-mail. */
export interface FoundPerson {
  id: string;
  name: string;
}

/** O que a adição ao Canal devolve: quem entrou agora e quantos Membros o Canal tem. */
export interface AddedMembersResult {
  addedPersonIds: string[];
  memberCount: number;
}

/**
 * Busca de Pessoas e adição ao Canal privado. Fica num módulo próprio porque o de Pessoas não pode
 * importar o de Conversas (que já importa o dele) e o tempo real já depende das Conversas; é o
 * mesmo desenho do `ChannelCreationService` e do `MessagesService`.
 */
@Injectable()
export class MembershipsService {
  private readonly logger = new Logger(MembershipsService.name);

  constructor(
    @Inject(ConversationsService)
    private readonly conversations: ConversationsService,
    @Inject(PeopleService) private readonly people: PeopleService,
    @Inject(RealtimePublisher) private readonly publisher: RealtimePublisher,
  ) {}

  /**
   * As Pessoas cujo nome casa com `q`, que não são Membros da Conversa `notMemberOf`, da qual quem
   * busca precisa ser Membro (`conversation_not_found`). Até o limite da busca, em ordem alfabética
   * pelo `Intl.Collator('pt-BR')`.
   */
  async searchPeople(
    searcherId: string,
    notMemberOf: string,
    q = '',
  ): Promise<FoundPerson[]> {
    await this.conversations.getForMember(notMemberOf, searcherId);
    const memberIds = await this.conversations.listMemberIds(notMemberOf);
    const found = await this.people.search(q, memberIds, PEOPLE_SEARCH_LIMIT);
    return found
      .map((person) => ({ id: person.id, name: person.name }))
      .sort((a, b) => compareConversationNames(a.name, b.name));
  }

  /**
   * Adiciona as Pessoas ao Canal privado pelo `addMembers` (a transação) e só depois publica
   * `conversation.member_added`, se alguém entrou agora. A publicação não derruba a resposta: a
   * adição já está gravada, e a falha só vai para o log (spec da F03, "Perda aceita").
   */
  async addMembersAndPublish(
    actorId: string,
    conversationId: string,
    personIds: string[],
  ): Promise<AddedMembersResult> {
    const { conversation, addedPersonIds, memberCount } =
      await this.conversations.addMembers(actorId, conversationId, personIds);
    if (addedPersonIds.length > 0) {
      void this.publishAdded(
        toConversationResponse(conversation, memberCount),
        addedPersonIds,
      );
    }
    return { addedPersonIds, memberCount };
  }

  private async publishAdded(
    conversation: ReturnType<typeof toConversationResponse>,
    addedPersonIds: string[],
  ): Promise<void> {
    try {
      const memberIds = await this.conversations.listMemberIds(conversation.id);
      const added = new Set(addedPersonIds);
      const previousIds = memberIds.filter((id) => !added.has(id));
      await this.publisher.memberAdded(
        conversation,
        addedPersonIds,
        previousIds,
      );
    } catch (error) {
      this.logger.error(
        `Falha ao publicar conversation.member_added da adição ao Canal ${conversation.id}.`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
