import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../sessions/auth.guard.js';
import { CurrentPerson } from '../sessions/current-person.decorator.js';
import type { SessionPerson } from '../sessions/sessions.service.js';
import { ChannelCreationService } from './channel-creation.service.js';
import {
  toConversationResponse,
  type ConversationResponse,
} from './conversation.response.js';
import { CreateConversationDto } from './create-conversation.dto.js';
import { ConversationsService } from './conversations.service.js';

@Controller('conversations')
@UseGuards(AuthGuard)
export class ConversationsController {
  constructor(
    @Inject(ConversationsService)
    private readonly conversations: ConversationsService,
    @Inject(ChannelCreationService)
    private readonly channelCreation: ChannelCreationService,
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

  @Post()
  async create(
    @CurrentPerson() person: SessionPerson,
    @Body() dto: CreateConversationDto,
  ): Promise<{ conversation: ConversationResponse }> {
    const conversation = await this.channelCreation.createChannelAndPublish(
      person.id,
      {
        kind: dto.kind,
        name: dto.name,
        topic: dto.topic,
        clientId: dto.client_id,
      },
    );
    return { conversation };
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
