const graphemes = new Intl.Segmenter("pt-BR", { granularity: "grapheme" });

/** O primeiro caractere visível da palavra: letra com acento combinado e emoji ficam inteiros. */
function firstGrapheme(word: string): string {
  const first = graphemes.segment(word)[Symbol.iterator]().next();
  return first.done ? "" : first.value.segment;
}

/**
 * Iniciais do nome: a primeira letra da primeira e da última palavra, em maiúsculas. Função pura,
 * usada pelo service do BFF e pelo cliente (a Mensagem do evento chega direto da API, sem passar
 * pelo servidor da web).
 */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return "";
  }
  const first = firstGrapheme(words[0]);
  const last = words.length > 1 ? firstGrapheme(words[words.length - 1]) : "";
  return `${first}${last}`.toLocaleUpperCase("pt-BR");
}
