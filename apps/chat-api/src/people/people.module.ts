import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PasswordHasher } from './password-hasher.js';
import { PeopleService } from './people.service.js';
import { Person } from './person.entity.js';

// O forFeature fica para registrar a entidade no `autoLoadEntities`; o acesso é pelo TransactionHost.
@Module({
  imports: [TypeOrmModule.forFeature([Person])],
  providers: [PeopleService, PasswordHasher],
  exports: [PeopleService, PasswordHasher],
})
export class PeopleModule {}
