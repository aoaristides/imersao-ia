import { Controller, Get, Inject, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../sessions/auth.guard.js';
import { CurrentPerson } from '../sessions/current-person.decorator.js';
import type { SessionPerson } from '../sessions/sessions.service.js';
import { MembershipsService, type FoundPerson } from './memberships.service.js';
import { SearchPeopleQuery } from './search-people.query.js';

/** `GET /v1/people`: a busca de Pessoas pelo nome. */
@Controller('people')
@UseGuards(AuthGuard)
export class PeopleController {
  constructor(
    @Inject(MembershipsService)
    private readonly memberships: MembershipsService,
  ) {}

  @Get()
  async search(
    @CurrentPerson() person: SessionPerson,
    @Query() query: SearchPeopleQuery,
  ): Promise<{ people: FoundPerson[] }> {
    const people = await this.memberships.searchPeople(
      person.id,
      query.not_member_of,
      query.q,
    );
    return { people };
  }
}
