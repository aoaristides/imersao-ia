"use client";

import { useId, useState } from "react";
import { createChannelAction } from "@/app/actions/create-channel";
import { Button } from "@/app/components/ui/button";
import { DialogClose, DialogContent } from "@/app/components/ui/dialog";
import { Field, fieldErrorId } from "@/app/components/ui/field";
import { Input } from "@/app/components/ui/input";
import type { Conversation } from "@/app/services/chat-api";
import { isValidChannelName, normalizeChannelNameInput, normalizeTopicInput } from "@/app/utils/channel-name";
import { sessionExpiredPathFor } from "@/app/utils/return-path";

type CreateChannelDialogProps = {
  isSubmitting: boolean;
  onSubmittingChange: (isSubmitting: boolean) => void;
  /** Chamada com o Canal criado, para quem abriu o diálogo fechá-lo e levar a Pessoa até ele. */
  onCreated: (conversation: Conversation) => void;
  /** Ao fechar, o Radix devolve o foco a quem abriu; quem chama pode impedir. */
  onCloseAutoFocus: (event: Event) => void;
};

/** O que deu errado na última tentativa: o nome em uso (no campo) ou outra falha (no diálogo). */
type CreateError = { kind: "name_taken"; name: string } | { kind: "failure" };

const FAILURE_MESSAGE = "Não foi possível criar o canal. Tente de novo.";

/**
 * O diálogo "Criar canal": o nome com o `#` fixo, que se ajusta à regra da API a cada tecla, e o
 * Tópico. O `client_id` nasce com o diálogo e vale até ele fechar: a nova tentativa depois de uma
 * falha o reenvia, e a API não cria dois Canais. O que foi preenchido nunca se perde numa falha.
 */
export function CreateChannelDialog({
  isSubmitting,
  onSubmittingChange,
  onCreated,
  onCloseAutoFocus,
}: CreateChannelDialogProps) {
  const nameId = useId();
  const topicId = useId();
  const hintId = `${nameId}-hint`;
  const [clientId] = useState(() => crypto.randomUUID());
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("");
  const [error, setError] = useState<CreateError | null>(null);
  const takenName = error?.kind === "name_taken" ? error.name : null;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || !isValidChannelName(name)) {
      return;
    }
    onSubmittingChange(true);
    setError(null);
    try {
      const result = await createChannelAction({ name, topic, clientId });
      if (result.kind === "ok") {
        onCreated(result.conversation);
      } else if (result.kind === "name_taken") {
        setError({ kind: "name_taken", name });
      } else if (result.kind === "unauthenticated") {
        window.location.assign(sessionExpiredPathFor(window.location.pathname + window.location.search));
      } else {
        setError({ kind: "failure" });
      }
    } catch {
      // Rede fora do ar ou servidor que não respondeu: a Server Action lança.
      setError({ kind: "failure" });
    } finally {
      onSubmittingChange(false);
    }
  }

  return (
    <DialogContent
      title="Criar canal"
      description="Canais organizam a conversa por assunto, projeto ou time."
      onCloseAutoFocus={onCloseAutoFocus}
    >
      <form onSubmit={submit} className="mt-4 flex flex-col gap-4">
        <Field id={nameId} label="Nome" error={takenName ? `Já existe um canal chamado #${takenName}.` : undefined}>
          <div className="relative">
            <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-body text-fg-muted">
              #
            </span>
            <Input
              id={nameId}
              value={name}
              onChange={(event) => {
                setName(normalizeChannelNameInput(event.target.value));
                setError((current) => (current?.kind === "name_taken" ? null : current));
              }}
              aria-invalid={takenName ? true : undefined}
              aria-describedby={takenName ? fieldErrorId(nameId) : hintId}
              autoComplete="off"
              spellCheck={false}
              className="pl-7"
            />
          </div>
          {!takenName && (
            <p id={hintId} className="text-small text-fg-muted">
              Minúsculas, sem espaços. Ex.: planejamento-q4
            </p>
          )}
        </Field>
        <Field
          id={topicId}
          label={
            <>
              Tópico <span className="font-normal text-fg-muted">(opcional)</span>
            </>
          }
        >
          <Input
            id={topicId}
            value={topic}
            onChange={(event) => setTopic(normalizeTopicInput(event.target.value))}
            autoComplete="off"
          />
        </Field>
        {error?.kind === "failure" && (
          <p role="alert" className="text-small text-danger-fg">
            {FAILURE_MESSAGE}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <DialogClose asChild>
            <Button type="button" variant="secondary" disabled={isSubmitting}>
              Cancelar
            </Button>
          </DialogClose>
          <Button type="submit" loading={isSubmitting} disabled={name === ""}>
            Criar canal
          </Button>
        </div>
      </form>
    </DialogContent>
  );
}
