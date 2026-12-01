import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ConversationHeader } from "@/app/components/conversation/conversation-header";
import { ConversationPanel } from "@/app/components/conversation/conversation-panel";
import { HistoryError } from "@/app/components/conversation/history-error";
import { HistoryLoading } from "@/app/components/conversation/history-loading";
import { RememberConversation } from "@/app/components/conversation/remember-conversation";
import {
  type Conversation,
  getConversation,
  getCurrentPerson,
  listLatestMessages,
} from "@/app/services/chat-api";
import { getSessionToken } from "@/app/services/session-cookie";
import { getTimeZone } from "@/app/services/time-zone-cookie";
import { initials } from "@/app/utils/initials";
import { sessionExpiredPathFor } from "@/app/utils/return-path";

type ConversationHistoryProps = { conversation: Conversation; token: string };

/** A parte lenta da Conversa: a Pessoa da Sessão e a primeira página do histórico, num `Suspense`. */
async function ConversationHistory({ conversation, token }: ConversationHistoryProps) {
  // A Pessoa da Sessão já foi lida pelo layout: a leitura memorizada não chama a API de novo.
  const [history, session] = await Promise.all([
    listLatestMessages(token, conversation.id),
    getCurrentPerson(token),
  ]);
  if (history.status === "unauthenticated" || session.status === "unauthenticated") {
    redirect(sessionExpiredPathFor(`/conversas/${conversation.id}`));
  }
  if (history.status === "not_found") {
    notFound();
  }
  if (history.status !== "ok" || session.status !== "ok") {
    return <HistoryError channelName={conversation.name ?? ""} />;
  }

  return (
    <ConversationPanel
      key={conversation.id}
      conversationId={conversation.id}
      channelKind={conversation.kind}
      channelName={conversation.name ?? ""}
      topic={conversation.topic}
      firstPage={history.page}
      author={{
        id: session.person.id,
        name: session.person.name,
        initials: initials(session.person.name),
      }}
      timeZone={await getTimeZone()}
      renderedAt={new Date().toISOString()}
    />
  );
}

/**
 * A Conversa em duas partes: a Conversa é lida primeiro e o cabeçalho sai com o nome; o histórico
 * (a Pessoa da Sessão e a primeira página) fica num `Suspense`, que mostra "Histórico carregando".
 * Falha ao ler a Conversa mostra o erro sem cabeçalho; endereço desconhecido, "Conversa não encontrada".
 */
export default async function ConversationPage({ params }: PageProps<"/conversas/[id]">) {
  const { id } = await params;
  const token = await getSessionToken();
  if (!token) {
    redirect(sessionExpiredPathFor(`/conversas/${id}`));
  }

  // A Pessoa da Sessão já foi lida pelo layout: a leitura memorizada não chama a API de novo.
  const [conversation, session] = await Promise.all([getConversation(token, id), getCurrentPerson(token)]);
  if (conversation.status === "unauthenticated" || session.status === "unauthenticated") {
    redirect(sessionExpiredPathFor(`/conversas/${id}`));
  }
  if (conversation.status === "not_found") {
    notFound();
  }
  if (conversation.status === "failure" || session.status !== "ok") {
    return <HistoryError />;
  }

  return (
    <>
      <RememberConversation conversationId={id} />
      <ConversationHeader conversation={conversation.conversation} personId={session.person.id} />
      <Suspense key={id} fallback={<HistoryLoading />}>
        <ConversationHistory conversation={conversation.conversation} token={token} />
      </Suspense>
    </>
  );
}
