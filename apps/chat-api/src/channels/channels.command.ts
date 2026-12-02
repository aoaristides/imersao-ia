import { DomainError } from '../common/errors/domain.error.js';
import type { CommandOutput } from '../accounts/accounts.command.js';
import type { ConversationsService } from '../conversations/conversations.service.js';

const USAGE = [
  'Uso:',
  '  pnpm channels create <nome> ["<tópico>"]',
  '  pnpm channels set-topic <nome> "<tópico>"',
  '  pnpm channels list',
  '  pnpm channels remove-member <nome> <e-mail>',
].join('\n');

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
    if (
      operation === 'create' &&
      (params.length === 1 || params.length === 2)
    ) {
      return this.create(params[0], params[1]);
    }
    if (operation === 'set-topic' && params.length === 2) {
      return this.setTopic(params[0], params[1]);
    }
    if (operation === 'list' && params.length === 0) {
      return this.list();
    }
    if (operation === 'remove-member' && params.length === 2) {
      return this.removeMember(params[0], params[1]);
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
      return this.fail(error);
    }
  }

  private async setTopic(name: string, topic: string): Promise<ExitCode> {
    try {
      const conversation = await this.conversations.setPublicChannelTopic(
        name,
        topic,
      );
      this.output.info(
        conversation.topic === null
          ? `Tópico apagado: #${conversation.name}`
          : `Tópico trocado: #${conversation.name}: ${conversation.topic}`,
      );
      return 0;
    } catch (error) {
      return this.fail(error);
    }
  }

  private async list(): Promise<ExitCode> {
    const channels = await this.conversations.listPublicChannels();
    for (const channel of channels) {
      const members = `${channel.memberCount} ${channel.memberCount === 1 ? 'Membro' : 'Membros'}`;
      this.output.info(
        `#${channel.name} (${members})${channel.topic === null ? '' : ` ${channel.topic}`}`,
      );
    }
    return 0;
  }

  private async removeMember(name: string, email: string): Promise<ExitCode> {
    try {
      const { conversation, person } = await this.conversations.removeMember(
        name,
        email,
      );
      this.output.info(`${person.name} saiu de #${conversation.name}.`);
      return 0;
    } catch (error) {
      return this.fail(error);
    }
  }

  /** Erro de domínio vira mensagem e código 1; qualquer outro sobe. */
  private fail(error: unknown): ExitCode {
    if (error instanceof DomainError) {
      this.output.error(error.message);
      return 1;
    }
    throw error;
  }
}
