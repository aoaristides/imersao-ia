import type { Message } from "@/app/services/chat-api";

/**
 * As pendentes sem a que a Mensagem gravada acabou de entregar: a de mesmo `client_id` e mesmo
 * autor. A resposta do envio que chegar depois não a recoloca, porque a Mensagem já está no cache.
 */
export function withoutDelivered<T extends Pick<Message, "clientId" | "author">>(
  pending: T[],
  delivered: Pick<Message, "clientId" | "author">,
): T[] {
  return pending.filter(
    (message) => !(message.clientId === delivered.clientId && message.author.id === delivered.author.id),
  );
}
