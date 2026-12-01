import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { parseCookie } from 'cookie';
import type { Env } from '../config/env.schema.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { UnauthenticatedError } from '../sessions/unauthenticated.error.js';
import type { RealtimeSocket } from './realtime.types.js';

/** Mensagem do `connect_error` quando a Sessão não vale (a mesma do código do REST). */
export const UNAUTHENTICATED_MESSAGE = 'unauthenticated';

/**
 * Verifica a Sessão no handshake, pelo mesmo `authenticate` do `AuthGuard` do REST, com o cookie
 * que o navegador manda no upgrade. Sem cookie, token desconhecido ou Sessão vencida, recusa com
 * `unauthenticated`.
 */
@Injectable()
export class SocketAuthMiddleware {
  private readonly logger = new Logger(SocketAuthMiddleware.name);

  constructor(
    @Inject(SessionsService) private readonly sessions: SessionsService,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
  ) {}

  async handle(
    socket: RealtimeSocket,
    next: (error?: Error) => void,
  ): Promise<void> {
    const cookieName = this.config.get('SESSION_COOKIE_NAME', { infer: true });
    const token = parseCookie(socket.handshake.headers.cookie ?? '')[
      cookieName
    ];
    if (!token) {
      next(new Error(UNAUTHENTICATED_MESSAGE));
      return;
    }

    try {
      const { sessionId, person } = await this.sessions.authenticate(token);
      socket.data.sessionId = sessionId;
      socket.data.token = token;
      socket.data.person = person;
      next();
    } catch (error) {
      if (error instanceof UnauthenticatedError) {
        next(new Error(UNAUTHENTICATED_MESSAGE));
        return;
      }
      // Falha da infraestrutura: o cliente tenta de novo, sem tratar como Sessão vencida.
      this.logger.error('Falha ao verificar a Sessão no handshake.', error);
      next(new Error('internal_error'));
    }
  }
}
