import type { Message, MessagePage } from "@/app/services/chat-api";

/**
 * Achata as páginas do histórico numa lista cronológica. `pages[0]` é a página mais recente e as
 * anteriores vêm depois dela, então a lista começa pela última página.
 */
export function flattenPages(pages: MessagePage[]): MessagePage["messages"] {
  return [...pages].reverse().flatMap((page) => page.messages);
}

/**
 * Junta a Mensagem gravada à página mais recente (`pages[0]`): em ordem de id (UUID v7, a ordem da
 * gravação), e um id que já está em qualquer página é ignorado. Serve ao evento `message.created`,
 * à resposta do envio e às Mensagens guardadas pelo provedor, em qualquer ordem de chegada.
 */
export function appendToLatestPage(pages: MessagePage[], message: Message): MessagePage[] {
  if (pages.some((page) => page.messages.some((item) => item.id === message.id))) {
    return pages;
  }
  const [latest, ...older] = pages;
  const position = latest.messages.findIndex((item) => item.id > message.id);
  const messages =
    position === -1
      ? [...latest.messages, message]
      : [...latest.messages.slice(0, position), message, ...latest.messages.slice(position)];
  return [{ ...latest, messages }, ...older];
}

/**
 * Põe a página mais recente lida de novo no lugar do cache: as anteriores saem e voltam por
 * rolagem. Quando ela traz as mesmas Mensagens que `pages[0]`, nada mudou desde a leitura e o
 * cache continua como está, com as páginas anteriores que a Pessoa já carregou.
 */
export function replaceLatestPage(pages: MessagePage[], latest: MessagePage): MessagePage[] {
  const current = pages[0];
  const isSamePage =
    current !== undefined &&
    current.hasMore === latest.hasMore &&
    current.messages.length === latest.messages.length &&
    current.messages.every((message, index) => message.id === latest.messages[index].id);
  return isSamePage ? pages : [latest];
}
