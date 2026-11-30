import { DomainError } from '../common/errors/domain.error.js';
import { PeopleService } from '../people/people.service.js';
import type { PasswordPrompt } from './password-prompt.js';

/** Saída do comando, separada do console para o teste conferir as mensagens. */
export interface CommandOutput {
  info(message: string): void;
  error(message: string): void;
}

const MAX_PASSWORD_LENGTH = 256;

const USAGE = 'Uso: pnpm accounts create <e-mail> "<nome>"';

/** Código de saída: 0 deu certo, 1 falhou, 2 uso incorreto. */
export type ExitCode = 0 | 1 | 2;

/**
 * O comando de contas: cada operação chama os mesmos services que a API usa. É uma classe
 * comum, e não um provider: o `cli.ts` a monta com o que o `AccountsModule` fornece.
 */
export class AccountsCommand {
  constructor(
    private readonly people: PeopleService,
    private readonly prompt: PasswordPrompt,
    private readonly output: CommandOutput,
  ) {}

  async run(args: string[]): Promise<ExitCode> {
    const [operation, ...params] = args;
    if (operation === 'create' && params.length === 2) {
      return this.create(params[0], params[1]);
    }

    this.output.error(USAGE);
    return 2;
  }

  private async create(email: string, name: string): Promise<ExitCode> {
    const password = await this.prompt.readPassword('Senha');
    if (password.length === 0 || password.length > MAX_PASSWORD_LENGTH) {
      this.output.error(
        `A senha precisa ter de 1 a ${MAX_PASSWORD_LENGTH} caracteres.`,
      );
      return 1;
    }

    try {
      const person = await this.people.create({ email, name, password });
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
}
