import { IsOptional, IsString, IsUUID } from 'class-validator';

/** Parâmetros de `GET /v1/people`. `not_member_of` é obrigatório nesta funcionalidade. */
export class SearchPeopleQuery {
  @IsOptional()
  @IsString()
  q?: string;

  @IsUUID()
  not_member_of: string;
}
