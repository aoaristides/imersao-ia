import { Module } from '@nestjs/common';
import { AppConfigModule } from '../config/config.module.js';
import { ConversationsModule } from '../conversations/conversations.module.js';
import { DatabaseModule } from '../database/database.module.js';

/** Contexto do comando de canais: configuração, banco e Conversas, sem HTTP. */
@Module({
  imports: [AppConfigModule, DatabaseModule, ConversationsModule],
})
export class ChannelsModule {}
