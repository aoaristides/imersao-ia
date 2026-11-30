import { DomainError } from '../common/errors/domain.error.js';
import { ConversationsService } from '../conversations/conversations.service.js';
import { PeopleService } from '../people/people.service.js';
import { SessionsService } from '../sessions/sessions.service.js';
import type { PasswordPrompt } from './password-prompt.js';

/** Saída do comando, separada do console para o teste conferir as mensagens. */
export interface CommandOutput {
  info(message: string): void;
  error(message: string): void;
}

const MAX_PASSWORD_LENGTH = 256;

const USAGE = [
  'Uso:',
  '  pnpm accounts create <e-mail> "<nome>"',
  '  pnpm accounts reset-password <e-mail>',
  '  pnpm accounts revoke-sessions <e-mail>',
  '  pnpm accounts purge-expired-sessions',
].join('\n');

/** Código de saída: 0 deu certo, 1 falhou, 2 uso incorreto. */
export type ExitCode = 0 | 1 | 2;

/**
 * O comando de contas: cada operação chama os mesmos services que a API usa. É uma classe
 * comum, e não um provider: o `cli.ts` a monta com o que o `AccountsModule` fornece.
 */
export class AccountsCommand {
  constructor(
    private readonly people: PeopleService,
    private readonly conversations: ConversationsService,
    private readonly sessions: SessionsService,
    private readonly prompt: PasswordPrompt,
    private readonly output: CommandOutput,
  ) {}

  async run(args: string[]): Promise<ExitCode> {
    const [operation, ...params] = args;
    if (operation === 'create' && params.length === 2) {
      return this.create(params[0], params[1]);
    }
    if (operation === 'reset-password' && params.length === 1) {
      return this.resetPassword(params[0]);
    }
    if (operation === 'revoke-sessions' && params.length === 1) {
      return this.revokeSessions(params[0]);
    }
    if (operation === 'purge-expired-sessions' && params.length === 0) {
      return this.purgeExpiredSessions();
    }

    this.output.error(USAGE);
    return 2;
  }

  private async create(email: string, name: string): Promise<ExitCode> {
    const password = await this.readValidPassword('Senha');
    if (password === null) {
      return 1;
    }

    try {
      const person = await this.conversations.createPersonInPublicChannels({
        email,
        name,
        password,
      });
      this.output.info(`Pessoa criada: ${person.email}`);
      return 0;
    } catch (error) {
      if (error instanceof DomainError) {
        this.output.error(error.message);
        return 1;
      }
      throw error;
    }
  }

  /** Troca a senha e revoga as Sessões numa transação só (LLD, "Sessão e login"). */
  private async resetPassword(email: string): Promise<ExitCode> {
    const person = await this.people.findByEmail(email);
    if (!person) {
      this.output.error(`Não existe Pessoa com o e-mail ${email}.`);
      return 1;
    }
    const password = await this.readValidPassword('Senha nova');
    if (password === null) {
      return 1;
    }

    const revoked = await this.sessions.resetPassword(person.id, password);
    this.output.info(
      `Senha redefinida: ${person.email} (${revoked} Sessão(ões) revogada(s))`,
    );
    return 0;
  }

  private async revokeSessions(email: string): Promise<ExitCode> {
    const person = await this.people.findByEmail(email);
    if (!person) {
      this.output.error(`Não existe Pessoa com o e-mail ${email}.`);
      return 1;
    }

    const revoked = await this.sessions.revokeAll(person.id);
    this.output.info(`Sessões revogadas: ${revoked} de ${person.email}`);
    return 0;
  }

  private async purgeExpiredSessions(): Promise<ExitCode> {
    const purged = await this.sessions.purgeExpired();
    this.output.info(`Sessões vencidas apagadas: ${purged}`);
    return 0;
  }

  /** Lê a senha do terminal. Devolve `null` (e avisa) quando o tamanho não é aceito. */
  private async readValidPassword(label: string): Promise<string | null> {
    const password = await this.prompt.readPassword(label);
    if (password.length === 0 || password.length > MAX_PASSWORD_LENGTH) {
      this.output.error(
        `A senha precisa ter de 1 a ${MAX_PASSWORD_LENGTH} caracteres.`,
      );
      return null;
    }
    return password;
  }
}
