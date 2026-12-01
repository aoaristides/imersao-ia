"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { startTransition, useRef, useState } from "react";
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
  // Depois de criar, o foco vai para a caixa de mensagem da Conversa, e não de volta para cá.
  const wasCreatedRef = useRef(false);

  function handleOpenChange(next: boolean) {
    if (!next && isSubmitting) {
      return;
    }
    if (next) {
      wasCreatedRef.current = false;
    }
    setIsOpen(next);
  }

  function handleCreated(conversation: Conversation) {
    wasCreatedRef.current = true;
    setIsOpen(false);
    onCreated(conversation);
    startTransition(() => {
      router.push(`/conversas/${conversation.id}`);
    });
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
      {isOpen && (
        <CreateChannelDialog
          isSubmitting={isSubmitting}
          onSubmittingChange={setIsSubmitting}
          onCreated={handleCreated}
          onCloseAutoFocus={(event) => {
            if (wasCreatedRef.current) {
              event.preventDefault();
            }
          }}
        />
      )}
    </Dialog>
  );
}
