/** Tamanho máximo do nome do Canal, em pontos de código (spec da F02, "Comando de canais"). */
export const MAX_CHANNEL_NAME_LENGTH = 80;

/** Tamanho máximo do Tópico, em pontos de código. */
export const MAX_TOPIC_LENGTH = 250;

const ALLOWED_NAME_CHARACTER = /[\p{L}\p{Nd}_-]/u;
const NAME_CHARACTERS = /^[\p{L}\p{Nd}_-]+$/u;
// Escrita como texto: um separador de linha Unicode literal quebraria a expressão regular.
const LINE_BREAKS = new RegExp("[\\r\\n\\u2028\\u2029]+", "g");

/** Corta o texto em `max` pontos de código, sem partir um emoji ao meio. */
function cutAt(text: string, max: number): string {
  return Array.from(text).slice(0, max).join("");
}

/**
 * Ajusta o que a Pessoa digita no nome à regra da API, a cada tecla: NFC, minúsculas, espaço vira
 * `-`, os caracteres fora da regra (letras, dígitos, `-` e `_`) não entram, e o texto é cortado em 80
 * pontos de código. `Planejamento Q4!` vira `planejamento-q4`.
 */
export function normalizeChannelNameInput(raw: string): string {
  const hyphenated = raw.normalize("NFC").toLowerCase().replace(/\s/gu, "-").normalize("NFC");
  const allowed = Array.from(hyphenated).filter((character) => ALLOWED_NAME_CHARACTER.test(character));
  return cutAt(allowed.join(""), MAX_CHANNEL_NAME_LENGTH);
}

/**
 * Ajusta o Tópico à regra da API: cada quebra de linha (ou sequência delas, como num texto colado)
 * vira um espaço, para as palavras não se juntarem, e o texto é cortado em 250 pontos de código.
 */
export function normalizeTopicInput(raw: string): string {
  return cutAt(raw.replace(LINE_BREAKS, " "), MAX_TOPIC_LENGTH);
}

/** O nome já ajustado vale para a API: de 1 a 80 pontos de código, só com os caracteres permitidos. */
export function isValidChannelName(name: string): boolean {
  const length = Array.from(name).length;
  const isLowerCase = name === name.toLowerCase();
  return length >= 1 && length <= MAX_CHANNEL_NAME_LENGTH && isLowerCase && NAME_CHARACTERS.test(name);
}
