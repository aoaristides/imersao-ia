"use client";

import { Users } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { AddPeopleStep } from "@/app/components/conversation/add-people-step";
import { MembersDialog } from "@/app/components/conversation/members-dialog";
import { Dialog, DialogTrigger } from "@/app/components/ui/dialog";
import type { Conversation } from "@/app/services/chat-api";

/** A chave da lista de Conversas no cache do SWR, a mesma da barra lateral (com a Pessoa). */
const CONVERSATIONS_PATH = "/api/conversations";

type MembersButtonProps = {
  /** A Conversa como o servidor a leu: o ponto de partida da quantidade. */
  conversation: Conversation;
  /** A Pessoa da Sessão: parte da chave do cache e o "(você)" da lista. */
  personId: string;
};

type View = "list" | "add";

/**
 * O botão do cabeçalho com a quantidade de Membros, que abre a lista. A quantidade vem do cache da
 * lista de Conversas da barra lateral (o `conversation.member_added` a atualiza), e a Conversa do
 * servidor é o ponto de partida. No Canal privado, "Adicionar pessoas" troca o conteúdo do mesmo
 * diálogo pelo passo de adicionar; adicionar, "Voltar", Esc ou o X mostram a lista de novo.
 */
export function MembersButton({ conversation, personId }: MembersButtonProps) {
  const { data } = useSWR<Conversation[]>([CONVERSATIONS_PATH, personId], null, {
    revalidateOnMount: false,
    revalidateIfStale: false,
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    shouldRetryOnError: false,
  });
  const memberCount = data?.find((item) => item.id === conversation.id)?.memberCount ?? conversation.memberCount;
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<View>("list");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleOpenChange(next: boolean) {
    if (!next && isSubmitting) {
      return;
    }
    if (!next && view === "add") {
      setView("list");
      return;
    }
    setIsOpen(next);
    if (next) {
      setView("list");
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={`Membros: ${memberCount}`}
          className="ml-auto inline-flex h-7 shrink-0 items-center gap-1 rounded-control border border-border-strong px-2 text-small font-bold text-fg transition-colors duration-100 hover:bg-surface-subtle"
        >
          <Users size={16} aria-hidden />
          {memberCount}
        </button>
      </DialogTrigger>
      {isOpen && view === "list" && (
        <MembersDialog conversation={conversation} personId={personId} onAddPeople={() => setView("add")} />
      )}
      {isOpen && view === "add" && (
        <AddPeopleStep
          conversation={conversation}
          isSubmitting={isSubmitting}
          secondaryLabel="Voltar"
          onSubmittingChange={setIsSubmitting}
          onAdded={() => setView("list")}
          onCloseAutoFocus={(event) => event.preventDefault()}
        />
      )}
    </Dialog>
  );
}
