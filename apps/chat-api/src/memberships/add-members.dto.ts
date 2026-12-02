import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsUUID,
} from 'class-validator';
import { MEMBERS_PER_ADDITION } from './membership-values.js';

/** Corpo de `POST /v1/conversations/:id/members`: de 1 até as Pessoas por adição, sem repetir. */
export class AddMembersDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MEMBERS_PER_ADDITION)
  @ArrayUnique((id: string) => id.toLowerCase())
  @IsUUID('all', { each: true })
  person_ids: string[];
}
