import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, IsUUID } from 'class-validator';
import { MaxCodePoints } from '../common/validation/max-code-points.js';

/** Tamanho máximo da Mensagem, em pontos de código (LLD, "Valores e configuração"). */
export const MAX_MESSAGE_LENGTH = 4000;

export class SendMessageDto {
  @IsUUID()
  client_id: string;

  /** Os espaços e as quebras de linha das pontas saem antes de validar. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxCodePoints(MAX_MESSAGE_LENGTH)
  body: string;
}
