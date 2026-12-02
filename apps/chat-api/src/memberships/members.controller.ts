import {
  Body,
  Controller,
  HttpCode,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../sessions/auth.guard.js';
import { CurrentPerson } from '../sessions/current-person.decorator.js';
import type { SessionPerson } from '../sessions/sessions.service.js';
import { AddMembersDto } from './add-members.dto.js';
import { MembershipsService } from './memberships.service.js';

/** `POST /v1/conversations/:id/members`: adicionar Pessoas ao Canal privado. */
@Controller('conversations/:id/members')
@UseGuards(AuthGuard)
export class MembersController {
  constructor(
    @Inject(MembershipsService)
    private readonly memberships: MembershipsService,
  ) {}

  @Post()
  @HttpCode(200)
  async add(
    @CurrentPerson() person: SessionPerson,
    @Param('id') id: string,
    @Body() dto: AddMembersDto,
  ): Promise<{ added_person_ids: string[]; member_count: number }> {
    const result = await this.memberships.addMembersAndPublish(
      person.id,
      id,
      dto.person_ids,
    );
    return {
      added_person_ids: result.addedPersonIds,
      member_count: result.memberCount,
    };
  }
}
