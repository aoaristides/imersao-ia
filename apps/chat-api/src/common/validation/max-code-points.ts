import { registerDecorator, type ValidationOptions } from 'class-validator';

/** Tamanho em pontos de código Unicode, igual ao `char_length` do Postgres: um emoji conta 1. */
export function countCodePoints(text: string): number {
  let count = 0;
  for (const _ of text) {
    count++;
  }
  return count;
}

/** Valida que o texto tem no máximo `max` pontos de código (e não unidades UTF-16). */
export function MaxCodePoints(max: number, options?: ValidationOptions) {
  return (target: object, propertyName: string): void => {
    registerDecorator({
      name: 'maxCodePoints',
      target: target.constructor,
      propertyName,
      constraints: [max],
      options,
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' && countCodePoints(value) <= max,
        defaultMessage: () =>
          `${propertyName} pode ter no máximo ${max} caracteres`,
      },
    });
  };
}
