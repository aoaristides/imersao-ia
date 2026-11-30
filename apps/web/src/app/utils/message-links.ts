export type TextSegment = { type: "text"; value: string } | { type: "link"; value: string };

/** Um `http://` ou `https://` que não começa no meio de uma palavra, até o próximo espaço. */
const URL_PATTERN = /(?<![\p{L}\p{N}])https?:\/\/[^\s<>]+/gu;
const TRAILING_PUNCTUATION = /[.,;:!?]$/;

function count(text: string, char: string): number {
  return text.split(char).length - 1;
}

/** Tira do fim do candidato a pontuação final e o `)` que não abriu dentro do link. */
function trimTrailing(candidate: string): string {
  let link = candidate;
  for (;;) {
    if (TRAILING_PUNCTUATION.test(link)) {
      link = link.slice(0, -1);
    } else if (link.endsWith(")") && count(link, ")") > count(link, "(")) {
      link = link.slice(0, -1);
    } else {
      return link;
    }
  }
}

function isWebAddress(link: string): boolean {
  try {
    const { protocol, host } = new URL(link);
    return (protocol === "http:" || protocol === "https:") && host !== "";
  } catch {
    return false;
  }
}

/**
 * Separa os endereços `http://` e `https://` do resto do texto, sem a pontuação final e sem o `)`
 * sem par. Qualquer outro esquema (`javascript:`, `ftp://`, `www.`) continua texto.
 */
export function splitLinks(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const match of text.matchAll(URL_PATTERN)) {
    const link = trimTrailing(match[0]);
    if (!isWebAddress(link)) {
      continue;
    }
    if (match.index > cursor) {
      segments.push({ type: "text", value: text.slice(cursor, match.index) });
    }
    segments.push({ type: "link", value: link });
    cursor = match.index + link.length;
  }
  if (cursor < text.length) {
    segments.push({ type: "text", value: text.slice(cursor) });
  }
  return segments;
}
