import { NestFactory } from '@nestjs/core';
import { ClsService } from 'nestjs-cls';
import { ConversationsService } from '../conversations/conversations.service.js';
import { PeopleService } from '../people/people.service.js';
import { AccountsCommand } from './accounts.command.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { AccountsModule } from './accounts.module.js';
import { TtyPasswordPrompt } from './password-prompt.js';

/** Entrada do comando de contas: `pnpm accounts <operação> ...`. */
async function main(): Promise<void> {
  const context = await NestFactory.createApplicationContext(AccountsModule, {
    logger: ['error', 'warn'],
  });
  try {
    const command = new AccountsCommand(
      context.get(PeopleService),
      context.get(ConversationsService),
      context.get(SessionsService),
      new TtyPasswordPrompt(),
      {
        info: (message) => console.log(message),
        error: (message) => console.error(message),
      },
    );
    // Fora do HTTP não há middleware: o comando roda dentro de um contexto do CLS.
    process.exitCode = await context
      .get(ClsService)
      .run(() => command.run(process.argv.slice(2)));
  } finally {
    await context.close();
  }
}
await main();
