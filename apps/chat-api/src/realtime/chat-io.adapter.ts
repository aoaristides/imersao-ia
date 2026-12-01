import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { ServerOptions } from 'socket.io';
import { PING_INTERVAL_MS, PING_TIMEOUT_MS } from './realtime-values.js';

/**
 * Adaptador do Socket.IO com as opções do servidor que dependem da configuração (`WEB_ORIGIN`):
 * o decorator do gateway só aceita valores fixos.
 *
 * Só o transporte `websocket`. Nele o navegador não faz CORS, então o `cors` não barra nada: a
 * origem do upgrade é conferida no `allowRequest`, e o `cors` com credenciais fica para um pedido
 * HTTP do Socket.IO.
 */
export class ChatIoAdapter extends IoAdapter {
  private readonly webOrigin: string;

  constructor(app: INestApplicationContext, webOrigin: string) {
    super(app);
    this.webOrigin = new URL(webOrigin).origin;
  }

  override createIOServer(port: number, options?: Partial<ServerOptions>) {
    const serverOptions: Partial<ServerOptions> = {
      ...options,
      transports: ['websocket'],
      pingInterval: PING_INTERVAL_MS,
      pingTimeout: PING_TIMEOUT_MS,
      cors: { origin: this.webOrigin, credentials: true },
      allowRequest: (request, callback) => {
        callback(null, request.headers.origin === this.webOrigin);
      },
    };
    // O Socket.IO completa o que falta (como o `path`) com os próprios padrões.
    return super.createIOServer(port, serverOptions as ServerOptions);
  }
}
