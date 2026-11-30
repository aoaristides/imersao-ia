import { DomainError } from '../common/errors/domain.error.js';
import type { CommandOutput } from '../accounts/accounts.command.js';
import type { ConversationsService } from '../conversations/conversations.service.js';

const USAGE = ['Uso:', '  pnpm channels create <nome> ["<tópico>"]'].join('\n');

/** Código de saída: 0 deu certo, 1 falhou, 2 uso incorreto. */
export type ExitCode = 0 | 1 | 2;

/**
 * O comando de canais: cada operação chama o service de Conversas, o mesmo que a API usa. É uma
 * classe comum, e não um provider: o `cli.ts` a monta com o que o `ChannelsModule` fornece.
 */
export class ChannelsCommand {
  constructor(
    private readonly conversations: ConversationsService,
    private readonly output: CommandOutput,
  ) {}

  async run(args: string[]): Promise<ExitCode> {
    const [operation, ...params] = args;
    if (operation === 'create' && (params.length === 1 || params.length === 2)) {
      return this.create(params[0], params[1]);
    }

    this.output.error(USAGE);
    return 2;
  }

  private async create(name: string, topic?: string): Promise<ExitCode> {
    try {
      const { conversation, memberCount } =
        await this.conversations.createPublicChannel(name, topic);
      this.output.info(
        `Canal criado: #${conversation.name} (${memberCount} Membro(s))`,
      );
      return 0;
    } catch (error) {
      if (error instanceof DomainError) {
        this.output.error(error.message);
        return 1;
      }
      throw error;
    }
  }
}
