"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { startTransition, useRef, useState } from "react";
import { AddPeopleStep } from "@/app/components/conversation/add-people-step";
import { Dialog, DialogTrigger } from "@/app/components/ui/dialog";
import { CreateChannelDialog } from "@/app/components/workspace-nav/create-channel-dialog";
import type { Conversation } from "@/app/services/chat-api";

/**
 * A SidebarAction "Adicionar canal", no fim da seção "Canais": abre o diálogo "Criar canal". Criado
 * o Canal, o diálogo fecha e leva a Pessoa a `/conversas/<id>`; `onCreated` põe o Canal na lista da
 * barra lateral na hora (o evento do tempo real, que chega depois, não o repete). Esc ou o X
 * fecham sem criar e devolvem o foco aqui, mas não enquanto o pedido está em andamento.
 */
export function AddChannelAction({ onCreated }: { onCreated: (conversation: Conversation) => void }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // O Canal privado recém-criado, enquanto o diálogo está no passo "Adicionar pessoas".
  const [addingTo, setAddingTo] = useState<Conversation | null>(null);
  // Depois de criar, o foco vai para a caixa de mensagem da Conversa, e não de volta para cá.
  const wasCreatedRef = useRef(false);

  function handleOpenChange(next: boolean) {
    if (!next && isSubmitting) {
      return;
    }
    if (next) {
      wasCreatedRef.current = false;
      setIsOpen(true);
      return;
    }
    // Fechar o passo "Adicionar pessoas" por Esc, pelo X ou por "Pular" abre o Canal só com quem o criou.
    if (addingTo) {
      finish(addingTo);
      return;
    }
    setIsOpen(false);
  }

  /** Fecha o diálogo e leva a Pessoa à Conversa criada. */
  function finish(conversation: Conversation) {
    wasCreatedRef.current = true;
    setIsOpen(false);
    setAddingTo(null);
    startTransition(() => {
      router.push(`/conversas/${conversation.id}`);
    });
  }

  function handleCreated(conversation: Conversation) {
    onCreated(conversation);
    // O diálogo de criar sai e o passo entra: o foco não volta ao botão nessa troca.
    wasCreatedRef.current = true;
    if (conversation.kind === "private_channel") {
      setAddingTo(conversation);
      return;
    }
    finish(conversation);
  }

  function keepFocusAfterCreating(event: Event) {
    if (wasCreatedRef.current) {
      event.preventDefault();
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex h-11 w-full items-center gap-2 rounded-item px-2 text-body text-sidebar-fg hover:bg-sidebar-hover hover:text-sidebar-fg-strong md:h-7"
        >
          <Plus size={16} aria-hidden className="shrink-0" />
          Adicionar canal
        </button>
      </DialogTrigger>
      {isOpen && !addingTo && (
        <CreateChannelDialog
          isSubmitting={isSubmitting}
          onSubmittingChange={setIsSubmitting}
          onCreated={handleCreated}
          onCloseAutoFocus={keepFocusAfterCreating}
        />
      )}
      {isOpen && addingTo && (
        <AddPeopleStep
          conversation={addingTo}
          isSubmitting={isSubmitting}
          secondaryLabel="Pular"
          onSubmittingChange={setIsSubmitting}
          onAdded={(memberCount) => {
            // A resposta da adição traz a quantidade de Membros; a lista só a aceita se for maior.
            onCreated({ ...addingTo, memberCount });
            finish(addingTo);
          }}
          onCloseAutoFocus={keepFocusAfterCreating}
        />
      )}
    </Dialog>
  );
}
