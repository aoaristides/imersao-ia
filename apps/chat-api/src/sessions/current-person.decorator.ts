import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequest } from './auth.guard.js';
import type { SessionPerson } from './sessions.service.js';

/** A Pessoa da Sessão, posta na requisição pelo `AuthGuard`. */
export const CurrentPerson = createParamDecorator(
  (_data: unknown, context: ExecutionContext): SessionPerson =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().person,
);
