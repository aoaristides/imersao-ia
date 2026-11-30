import { countCodePoints } from '../common/validation/max-code-points.js';

/** Tamanho máximo do nome do Canal, em pontos de código (spec da F02, "Comando de canais"). */
export const MAX_CHANNEL_NAME_LENGTH = 80;

/** Tamanho máximo do Tópico, em pontos de código. */
export const MAX_TOPIC_LENGTH = 250;

export type ParseResult =
  | { valid: true; value: string }
  | { valid: false; reason: string };

const NAME_CHARACTERS = /^[\p{L}\p{Nd}_-]+$/u;
const LINE_BREAK = /[\r\n\u2028\u2029]/;

function length(text: string): number {
  return countCodePoints(text);
}

/**
 * Valida o nome do Canal: de 1 a 80 caracteres, em minúsculas, só com letras (inclusive
 * acentuadas), dígitos, `-` e `_`, sem espaços nem `#`. Normaliza para NFC antes de validar.
 */
export function parseChannelName(raw: string): ParseResult {
  const name = raw.normalize('NFC');
  if (length(name) < 1 || length(name) > MAX_CHANNEL_NAME_LENGTH) {
    return {
      valid: false,
      reason: `O nome do Canal precisa ter de 1 a ${MAX_CHANNEL_NAME_LENGTH} caracteres.`,
    };
  }
  if (name !== name.toLowerCase()) {
    return {
      valid: false,
      reason: 'O nome do Canal precisa estar em minúsculas.',
    };
  }
  if (!NAME_CHARACTERS.test(name)) {
    return {
      valid: false,
      reason:
        'O nome do Canal só pode ter letras, dígitos, "-" e "_", sem espaços nem "#".',
    };
  }
  return { valid: true, value: name };
}

/**
 * Valida o Tópico: até 250 caracteres, numa linha só. Os espaços das pontas saem, e o Tópico
 * vazio vira `null`.
 */
export function parseTopic(raw: string): ParseResult | { valid: true; value: null } {
  const topic = raw.trim();
  if (topic === '') {
    return { valid: true, value: null };
  }
  if (LINE_BREAK.test(topic)) {
    return {
      valid: false,
      reason: 'O Tópico precisa ter uma linha só, sem quebra de linha.',
    };
  }
  if (length(topic) > MAX_TOPIC_LENGTH) {
    return {
      valid: false,
      reason: `O Tópico pode ter até ${MAX_TOPIC_LENGTH} caracteres.`,
    };
  }
  return { valid: true, value: topic };
}
