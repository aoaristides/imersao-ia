import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { STATUS_CODES } from 'node:http';
import { DomainError } from './domain.error.js';
import { ERROR_STATUS, type ErrorCode } from './error-code.js';

interface ProblemDetails {
  type: 'about:blank';
  title: string;
  status: number;
  detail: string;
  code: ErrorCode;
}

/** Texto fixo por código, para os erros que não são de domínio: a mensagem da exceção não sai. */
const DETAIL_BY_CODE: Record<ErrorCode, string> = {
  validation_failed: 'A requisição tem dados inválidos.',
  invalid_credentials: 'E-mail ou senha incorretos.',
  unauthenticated: 'A sessão não existe ou não vale mais.',
  too_many_login_attempts:
    'Tentativas de entrar demais. Aguarde alguns minutos e tente de novo.',
  email_already_registered: 'Já existe uma Pessoa com esse e-mail.',
  conversation_not_found: 'A Conversa não foi encontrada.',
  channel_name_taken: 'Já existe um canal com esse nome.',
  members_not_editable: 'Só é possível adicionar Pessoas a um Canal privado.',
  not_found: 'O recurso não foi encontrado.',
  payload_too_large: 'O corpo da requisição é grande demais.',
  request_rejected: 'A requisição foi recusada.',
  internal_error: 'Ocorreu um erro interno. Tente novamente mais tarde.',
};

const BODY_READER_ERROR_TYPE =
  /^(entity|encoding|charset|request|stream|parameters)\./;

/**
 * Filter global: único lugar que desenha a resposta de erro (RFC 9457,
 * `application/problem+json`). Traduz o erro de domínio, a `HttpException` e o erro do
 * leitor do corpo do Express; todo o resto é erro inesperado, registrado em log e
 * respondido como 500 sem mensagem interna nem stack trace.
 */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<Request>();

    const problem = this.toProblem(exception);
    if (problem.status >= 500) {
      this.logger.error(
        `Erro inesperado em ${request.method} ${request.path}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    if (response.headersSent) {
      return;
    }
    if (
      exception instanceof DomainError &&
      exception.retryAfterSeconds !== undefined
    ) {
      response.setHeader('Retry-After', String(exception.retryAfterSeconds));
    }
    response
      .status(problem.status)
      .type('application/problem+json')
      .send(JSON.stringify(problem));
  }

  private toProblem(exception: unknown): ProblemDetails {
    if (exception instanceof DomainError) {
      return this.build(
        exception.code,
        ERROR_STATUS[exception.code],
        exception.message,
      );
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      return status < 500
        ? this.fromClientStatus(status)
        : this.build('internal_error', 500);
    }

    const bodyReaderStatus = this.bodyReaderStatus(exception);
    if (bodyReaderStatus !== null) {
      return this.fromClientStatus(bodyReaderStatus);
    }

    return this.build('internal_error', 500);
  }

  /** O leitor do corpo do Express traz `status` e `type`; qualquer outro `statusCode` é ignorado. */
  private bodyReaderStatus(exception: unknown): number | null {
    if (!(exception instanceof Error)) {
      return null;
    }
    const { status, type } = exception as { status?: unknown; type?: unknown };
    const isClientStatus =
      typeof status === 'number' && status >= 400 && status < 500;
    const isBodyReader =
      typeof type === 'string' && BODY_READER_ERROR_TYPE.test(type);
    return isClientStatus && isBodyReader ? status : null;
  }

  private fromClientStatus(status: number): ProblemDetails {
    if (status === 400) {
      return this.build('validation_failed', 400);
    }
    if (status === 404) {
      return this.build('not_found', 404);
    }
    if (status === 413) {
      return this.build('payload_too_large', 413);
    }
    return this.build('request_rejected', status);
  }

  private build(
    code: ErrorCode,
    status: number,
    detail: string = DETAIL_BY_CODE[code],
  ): ProblemDetails {
    return {
      type: 'about:blank',
      title: STATUS_CODES[status] ?? 'Error',
      status,
      detail,
      code,
    };
  }
}
