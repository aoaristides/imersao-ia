import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from './auth.guard.js';
import { CurrentPerson, CurrentSessionId } from './current-person.decorator.js';
import { LoginDto } from './login.dto.js';
import {
  SessionsService,
  type LoginResult,
  type SessionPerson,
} from './sessions.service.js';

@Controller('sessions')
export class SessionsController {
  constructor(
    @Inject(SessionsService) private readonly sessions: SessionsService,
  ) {}

  @Post()
  login(@Body() dto: LoginDto): Promise<LoginResult> {
    return this.sessions.login(dto.email, dto.password);
  }

  @Get('current')
  @UseGuards(AuthGuard)
  current(@CurrentPerson() person: SessionPerson): { person: SessionPerson } {
    return { person };
  }

  @Delete('current')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  logout(@CurrentSessionId() sessionId: string): Promise<void> {
    return this.sessions.logout(sessionId);
  }
}
