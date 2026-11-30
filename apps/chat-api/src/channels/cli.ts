import { NestFactory } from '@nestjs/core';
import { ClsService } from 'nestjs-cls';
import { ConversationsService } from '../conversations/conversations.service.js';
import { ChannelsCommand } from './channels.command.js';
import { ChannelsModule } from './channels.module.js';

/** Entrada do comando de canais: `pnpm channels <operação> ...`. */
async function main(): Promise<void> {
  const context = await NestFactory.createApplicationContext(ChannelsModule, {
    logger: ['error', 'warn'],
  });
  try {
    const command = new ChannelsCommand(context.get(ConversationsService), {
      info: (message) => console.log(message),
      error: (message) => console.error(message),
    });
    // Fora do HTTP não há middleware: o comando roda dentro de um contexto do CLS.
    process.exitCode = await context
      .get(ClsService)
      .run(() => command.run(process.argv.slice(2)));
  } finally {
    await context.close();
  }
}
await main();
