import {
  Body,
  Controller,
  Get,
  Logger,
  Post,
  type INestApplication,
} from '@nestjs/common';
import { IsString } from 'class-validator';
import request from 'supertest';
import { DomainError } from '../src/common/errors/domain.error.js';
import type { ErrorCode } from '../src/common/errors/error-code.js';
import { createTestApp } from './support/create-test-app.js';

class NoteMissingError extends DomainError {
  readonly code: ErrorCode = 'not_found';

  constructor() {
    super('A anotação não existe.');
  }
}

class EchoDto {
  @IsString()
  text: string;
}

const INTERNAL_DETAIL = 'senha do banco: hunter2 em /srv/interno';

@Controller('probe')
class ProbeController {
  @Get('boom')
  boom(): never {
    throw new Error(INTERNAL_DETAIL);
  }

  @Get('missing-note')
  missingNote(): never {
    throw new NoteMissingError();
  }

  @Post('echo')
  echo(@Body() dto: EchoDto): EchoDto {
    return dto;
  }
}

describe('Erros da API', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp({ controllers: [ProbeController] });
  });

  afterAll(async () => {
    await app.close();
  });

  it('responde 404 em problem+json com o code not_found numa rota inexistente', async () => {
    const response = await request(app.getHttpServer()).get(
      '/v1/rota-inexistente',
    );

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(
      /^application\/problem\+json/,
    );
    expect(response.body).toMatchObject({
      type: 'about:blank',
      title: 'Not Found',
      status: 404,
      code: 'not_found',
    });
  });

  it('responde 500 sem a mensagem interna nem stack trace e registra o erro em log', async () => {
    const logged = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => {});

    const response = await request(app.getHttpServer()).get('/v1/probe/boom');

    expect(response.status).toBe(500);
    expect(response.headers['content-type']).toMatch(
      /^application\/problem\+json/,
    );
    expect(response.body).toMatchObject({
      status: 500,
      code: 'internal_error',
    });
    expect(response.text).not.toContain(INTERNAL_DETAIL);
    expect(response.text).not.toContain('at ');
    expect(logged).toHaveBeenCalledWith(
      expect.any(String),
      expect.stringContaining(INTERNAL_DETAIL),
    );
    logged.mockRestore();
  });

  it('traduz o erro de domínio no status do code e leva a mensagem no detail', async () => {
    const response = await request(app.getHttpServer()).get(
      '/v1/probe/missing-note',
    );

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      code: 'not_found',
      detail: 'A anotação não existe.',
    });
  });

  it('responde 400 com validation_failed quando o corpo não passa na validação', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/probe/echo')
      .send({ text: 123 });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      status: 400,
      code: 'validation_failed',
    });
  });

  it('responde 400 com validation_failed quando o JSON está malformado', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/probe/echo')
      .set('Content-Type', 'application/json')
      .send('{"text": ');

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(
      /^application\/problem\+json/,
    );
    expect(response.body).toMatchObject({
      status: 400,
      code: 'validation_failed',
    });
  });

  it('responde 413 com payload_too_large quando o corpo passa do limite', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/probe/echo')
      .send({ text: 'a'.repeat(200_000) });

    expect(response.status).toBe(413);
    expect(response.body).toMatchObject({
      status: 413,
      code: 'payload_too_large',
    });
  });
});
