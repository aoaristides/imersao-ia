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
    return {
      conversations: conversations.map((item) =>
        toConversationResponse(item.conversation, item.memberCount),
      ),
    };
  }

  @Get(':id/members')
  async listMembers(
    @CurrentPerson() person: SessionPerson,
    @Param('id') id: string,
  ): Promise<{ members: { id: string; name: string }[] }> {
    const members = await this.conversations.listMembers(id, person.id);
    return { members };
  }

  @Get(':id')
  async get(
    @CurrentPerson() person: SessionPerson,
    @Param('id') id: string,
  ): Promise<{ conversation: ConversationResponse }> {
    const { conversation, memberCount } =
      await this.conversations.getDetailsForMember(id, person.id);
    return { conversation: toConversationResponse(conversation, memberCount) };
  }
}
