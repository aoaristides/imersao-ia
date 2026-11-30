/** Tamanho máximo da Mensagem, em pontos de código Unicode (LLD, "Valores e configuração"). */
export const MAX_MESSAGE_LENGTH = 4000;

/** Quantos caracteres o texto tem, contados em pontos de código, como a API e o banco: um emoji conta 1. */
export function countCharacters(text: string): number {
  return Array.from(text).length;
}

/** O texto como a API o grava: sem os espaços e as quebras de linha das pontas. */
export function normalizeMessageText(text: string): string {
  return text.trim();
}

/** Quantos caracteres passam do limite, já sem as pontas; 0 dentro do limite. */
export function charactersOverLimit(text: string): number {
  return Math.max(0, countCharacters(normalizeMessageText(text)) - MAX_MESSAGE_LENGTH);
}

/** O texto pode ser enviado: não é vazio e cabe no limite. */
export function canSendText(text: string): boolean {
  const length = countCharacters(normalizeMessageText(text));
  return length > 0 && length <= MAX_MESSAGE_LENGTH;
}
