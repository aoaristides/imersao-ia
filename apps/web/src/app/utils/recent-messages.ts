import type { Message, MessagePage } from "@/app/services/chat-api";

/** Quantas Mensagens o provedor guarda por Conversa, desde a conexão. */
export const RECENT_MESSAGES_LIMIT = 100;

/**
 * Guarda a Mensagem na lista da Conversa: em ordem de id, sem repetir id, e só as últimas
 * `RECENT_MESSAGES_LIMIT`. Devolve uma lista nova.
 */
export function rememberMessage(recent: Message[], message: Message): Message[] {
  if (recent.some((item) => item.id === message.id)) {
    return recent;
  }
  const position = recent.findIndex((item) => item.id > message.id);
  const next =
    position === -1
      ? [...recent, message]
      : [...recent.slice(0, position), message, ...recent.slice(position)];
  return next.slice(-RECENT_MESSAGES_LIMIT);
}

/**
 * As Mensagens guardadas que a primeira página do servidor não tem: as que a página não contém e
 * que são mais novas que a mais antiga dela (as mais novas que a página inteira, e as gravadas com
 * id intermediário depois da leitura). Sem Mensagens na página, todas.
 */
export function newerThanPage(recent: Message[], page: MessagePage): Message[] {
  const oldest = page.messages[0];
  const known = new Set(page.messages.map((message) => message.id));
  return recent.filter((message) => !known.has(message.id) && (!oldest || message.id > oldest.id));
}
