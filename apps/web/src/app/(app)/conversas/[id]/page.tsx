import { notFound, redirect } from "next/navigation";
import { ConversationHeader } from "@/app/components/conversation/conversation-header";
import { RememberConversation } from "@/app/components/conversation/remember-conversation";
import { ConversationPanel } from "@/app/components/conversation/conversation-panel";
import { getConversation, getCurrentPerson, listLatestMessages } from "@/app/services/chat-api";
import { initials } from "@/app/utils/initials";
import { getSessionToken } from "@/app/services/session-cookie";
import { getTimeZone } from "@/app/services/time-zone-cookie";
import { sessionExpiredPathFor } from "@/app/utils/return-path";

/**
 * A Conversa: o cabeçalho e a página mais recente do histórico, lidos aqui; a lista viva e a
 * caixa de mensagem ficam no cliente. Endereço desconhecido mostra "Conversa não encontrada".
 */
export default async function ConversationPage({ params }: PageProps<"/conversas/[id]">) {
  const { id } = await params;
  const token = await getSessionToken();
  if (!token) {
    redirect(sessionExpiredPathFor(`/conversas/${id}`));
  }

  // A Pessoa da Sessão já foi lida pelo layout: a leitura memorizada não chama a API de novo.
  const [conversation, history, session] = await Promise.all([
    getConversation(token, id),
    listLatestMessages(token, id),
    getCurrentPerson(token),
  ]);
  if (
    conversation.status === "unauthenticated" ||
    history.status === "unauthenticated" ||
    session.status === "unauthenticated"
  ) {
    redirect(sessionExpiredPathFor(`/conversas/${id}`));
  }
  if (conversation.status === "not_found" || history.status === "not_found") {
    notFound();
  }
  if (conversation.status === "failure" || history.status === "failure" || session.status !== "ok") {
    // A tela de erro certa é da F02-T06 e da F02-T07; até lá, vale o erro padrão do Next.
    throw new Error("Não foi possível carregar a Conversa.");
  }

  const channelName = conversation.conversation.name ?? "";
  return (
    <>
      <RememberConversation conversationId={id} />
      <ConversationHeader conversation={conversation.conversation} />
      <ConversationPanel
        key={id}
        conversationId={id}
        channelName={channelName}
        topic={conversation.conversation.topic}
        firstPage={history.page}
        author={{
          id: session.person.id,
          name: session.person.name,
          initials: initials(session.person.name),
        }}
        timeZone={await getTimeZone()}
        renderedAt={new Date().toISOString()}
      />
    </>
  );
}
