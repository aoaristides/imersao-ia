import { Body, Controller, Inject, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../sessions/auth.guard.js';
import { CurrentPerson } from '../sessions/current-person.decorator.js';
import type { SessionPerson } from '../sessions/sessions.service.js';
import { ChannelCreationService } from './channel-creation.service.js';
import type { ConversationResponse } from './conversation.response.js';
import { CreateConversationDto } from './create-conversation.dto.js';

/** `POST /v1/conversations`: a criação de Canal, que grava e publica o evento. */
@Controller('conversations')
@UseGuards(AuthGuard)
export class ChannelCreationController {
  constructor(
    @Inject(ChannelCreationService)
    private readonly channelCreation: ChannelCreationService,
  ) {}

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
}
