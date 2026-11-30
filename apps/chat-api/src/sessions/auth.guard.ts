import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { parseCookie } from 'cookie';
import type { Request } from 'express';
import type { Env } from '../config/env.schema.js';
import { SessionsService, type SessionPerson } from './sessions.service.js';
import { UnauthenticatedError } from './unauthenticated.error.js';

/** Requisição que passou pelo `AuthGuard`, com a Pessoa da Sessão. */
export type AuthenticatedRequest = Request & { person: SessionPerson };

/**
 * Lê a Sessão do cookie, a mesma credencial que o BFF repassa, e põe a Pessoa na requisição.
 * Reaproveitável por qualquer rota e, na F03, pelo handshake do WebSocket.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(SessionsService) private readonly sessions: SessionsService,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const cookieName = this.config.get('SESSION_COOKIE_NAME', { infer: true });
    const token = parseCookie(request.headers.cookie ?? '')[cookieName];
    if (!token) {
      throw new UnauthenticatedError();
    }

    request.person = await this.sessions.authenticate(token);
    return true;
  }
}
