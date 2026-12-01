import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../sessions/auth.guard.js';
import { CurrentPerson } from '../sessions/current-person.decorator.js';
import type { SessionPerson } from '../sessions/sessions.service.js';
import type { MessageResponse } from './message.response.js';
import { ListMessagesQuery } from './list-messages.query.js';
import { SendMessageDto } from './send-message.dto.js';
import { MessagesService } from './messages.service.js';

@Controller('conversations/:conversationId/messages')
@UseGuards(AuthGuard)
export class MessagesController {
  constructor(
    @Inject(MessagesService) private readonly messages: MessagesService,
  ) {}

  @Get()
  async list(
    @CurrentPerson() person: SessionPerson,
    @Param('conversationId') conversationId: string,
    @Query() query: ListMessagesQuery,
  ): Promise<{ messages: MessageResponse[]; has_more: boolean }> {
    const page = await this.messages.listPage(conversationId, person.id, query);
    return { messages: page.messages, has_more: page.hasMore };
  }

  @Post()
  async send(
    @CurrentPerson() person: SessionPerson,
    @Param('conversationId') conversationId: string,
    @Body() dto: SendMessageDto,
  ): Promise<{ message: MessageResponse }> {
    const message = await this.messages.sendMessage(conversationId, person, {
      clientId: dto.client_id,
      body: dto.body,
    });
    return { message };
  }
}
