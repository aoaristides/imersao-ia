import { IsIn, IsOptional, IsString, IsUUID } from 'class-validator';

/**
 * Corpo de `POST /v1/conversations`. Aqui só o formato; o nome e o Tópico passam pela regra da F02
 * no service, depois da conferência do `client_id` (spec da F04, "Conversas"). Nesta tarefa o
 * `kind` aceita só o Canal público.
 */
export class CreateConversationDto {
  @IsIn(['public_channel'])
  kind: 'public_channel';

  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  topic?: string;

  @IsUUID()
  client_id: string;
}
