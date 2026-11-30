import { Controller, Get, Inject, Param, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../sessions/auth.guard.js';
import { CurrentPerson } from '../sessions/current-person.decorator.js';
import type { SessionPerson } from '../sessions/sessions.service.js';
import {
  toConversationResponse,
  type ConversationResponse,
} from './conversation.response.js';
import { ConversationsService } from './conversations.service.js';

@Controller('conversations')
@UseGuards(AuthGuard)
export class ConversationsController {
  constructor(
    @Inject(ConversationsService)
    private readonly conversations: ConversationsService,
  ) {}

  @Get()
  async list(
    @CurrentPerson() person: SessionPerson,
  ): Promise<{ conversations: ConversationResponse[] }> {
    const conversations = await this.conversations.listForMember(person.id);
    return { conversations: conversations.map(toConversationResponse) };
  }

  @Get(':id')
  async get(
    @CurrentPerson() person: SessionPerson,
    @Param('id') id: string,
  ): Promise<{ conversation: ConversationResponse }> {
    const conversation = await this.conversations.getForMember(id, person.id);
    return { conversation: toConversationResponse(conversation) };
  }
}
