import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PeopleModule } from '../people/people.module.js';
import { AuthGuard } from './auth.guard.js';
import { Session } from './session.entity.js';
import { SessionsController } from './sessions.controller.js';
import { SessionsService } from './sessions.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Session]), PeopleModule],
  controllers: [SessionsController],
  providers: [SessionsService, AuthGuard],
  exports: [SessionsService, AuthGuard],
})
export class SessionsModule {}
