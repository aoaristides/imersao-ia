"use client";

import { useEffect, useRef, useState } from "react";
import { useRealtime } from "@/app/components/realtime/realtime-provider";
import { Button } from "@/app/components/ui/button";
import { DialogContent } from "@/app/components/ui/dialog";
import { PersonRow } from "@/app/components/user/person-row";
import type { ConversationKind, PersonOption } from "@/app/services/chat-api";
import { sessionExpiredPathFor } from "@/app/utils/return-path";

const LOAD_FAILURE_MESSAGE = "Não foi possível carregar os membros.";

type MembersDialogProps = {
  conversation: { id: string; kind: ConversationKind; name: string | null };
  /** A Pessoa da Sessão, que ganha o "(você)". */
  personId: string;
  /** Abre o passo "Adicionar pessoas", só no Canal privado. */
  onAddPeople: () => void;
};

/**
 * A lista de Membros: lida de `GET /api/conversations/:id/members` ao abrir e de novo a cada
 * `conversation.member_added` daquela Conversa (e a cada `sync` com `reset`) enquanto está aberta.
 * Só vale a resposta da última leitura. "Adicionar pessoas" aparece só no Canal privado.
 */
export function MembersDialog({ conversation, personId, onAddPeople }: MembersDialogProps) {
  const realtime = useRealtime();
  const [members, setMembers] = useState<PersonOption[] | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  // Contador de leituras: só a resposta da última vale.
  const readCountRef = useRef(0);
  // A leitura do efeito, para o botão "Tentar de novo".
  const loadRef = useRef<() => void>(() => {});
  const conversationId = conversation.id;

  useEffect(() => {
    let isCancelled = false;

    async function load() {
      const readNumber = ++readCountRef.current;
      try {
        const response = await fetch(`/api/conversations/${encodeURIComponent(conversationId)}/members`);
        if (isCancelled || readNumber !== readCountRef.current) {
          return;
        }
        if (response.status === 401) {
          window.location.assign(sessionExpiredPathFor(window.location.pathname + window.location.search));
          return;
        }
        if (!response.ok) {
          throw new Error(`Falha ao ler os membros (${response.status}).`);
        }
        const body = (await response.json()) as { members: PersonOption[] };
        if (!isCancelled && readNumber === readCountRef.current) {
          setMembers(body.members);
          setHasFailed(false);
        }
      } catch {
        if (!isCancelled && readNumber === readCountRef.current) {
          setHasFailed(true);
        }
      }
    }

    loadRef.current = () => void load();
    void load();
    const unsubscribe = realtime.subscribe({
      onConversationAdded: (added) => {
        if (added.conversation.id === conversationId) {
          void load();
        }
      },
      onSync: (event) => {
        if (event.reset) {
          void load();
        }
      },
    });
    return () => {
      isCancelled = true;
      unsubscribe();
    };
    // O provedor não muda enquanto a lista está aberta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  return (
    <DialogContent
      title={`Membros de #${conversation.name ?? ""}`}
      description="As pessoas que fazem parte deste canal."
      isDescriptionHidden
    >
      <div className="mt-4 flex flex-col gap-3">
        {members !== null && (
          <ul aria-label="Membros" className="flex max-h-80 flex-col overflow-y-auto">
            {members.map((member) => (
              <li key={member.id}>
                <PersonRow person={member} suffix={member.id === personId ? "(você)" : undefined} />
              </li>
            ))}
          </ul>
        )}
        {members === null && !hasFailed && (
          <p role="status" className="py-2 text-body text-fg-muted">
            Carregando os membros...
          </p>
        )}
        {hasFailed && (
          <div className="flex items-center gap-3">
            <p role="alert" className="text-small text-danger-fg">
              {LOAD_FAILURE_MESSAGE}
            </p>
            <Button type="button" variant="secondary" size="sm" onClick={() => loadRef.current()}>
              Tentar de novo
            </Button>
          </div>
        )}
        {conversation.kind === "private_channel" && (
          <div className="flex justify-end">
            <Button type="button" onClick={onAddPeople}>
              Adicionar pessoas
            </Button>
          </div>
        )}
      </div>
    </DialogContent>
  );
}
