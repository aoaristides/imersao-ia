import { createInterface } from 'node:readline';

/** Leitura da senha pelo terminal. Fica atrás de uma interface para o teste substituí-la. */
export interface PasswordPrompt {
  readPassword(label: string): Promise<string>;
}

/** Lê a senha com o terminal em modo raw, sem eco. Sem terminal, lê uma linha da entrada padrão. */
export class TtyPasswordPrompt implements PasswordPrompt {
  readPassword(label: string): Promise<string> {
    const input = process.stdin;
    if (!input.isTTY) {
      return this.readLine(label);
    }

    return new Promise((resolve, reject) => {
      let value = '';
      process.stdout.write(`${label}: `);
      input.setRawMode(true);
      input.setEncoding('utf8');
      input.resume();

      const finish = (): void => {
        input.off('data', onData);
        input.setRawMode(false);
        input.pause();
        process.stdout.write('\n');
      };
      const onData = (chunk: string): void => {
        for (const char of chunk) {
          if (char === '\r' || char === '\n' || char === '\u0004') {
            finish();
            resolve(value);
            return;
          }
          if (char === '\u0003') {
            finish();
            reject(new Error('Leitura da senha cancelada.'));
            return;
          }
          if (char === '\u007f' || char === '\b') {
            value = Array.from(value).slice(0, -1).join('');
          } else {
            value += char;
          }
        }
      };
      input.on('data', onData);
    });
  }

  private async readLine(label: string): Promise<string> {
    process.stderr.write(`${label}: `);
    const lines = createInterface({ input: process.stdin });
    try {
      for await (const line of lines) {
        return line;
      }
      return '';
    } finally {
      lines.close();
    }
  }
}
