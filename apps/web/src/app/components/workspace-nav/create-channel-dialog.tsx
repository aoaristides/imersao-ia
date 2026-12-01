"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { createChannelAction } from "@/app/actions/create-channel";
import { Button } from "@/app/components/ui/button";
import { DialogClose, DialogContent } from "@/app/components/ui/dialog";
import { Field, fieldErrorId } from "@/app/components/ui/field";
import { Input } from "@/app/components/ui/input";
import { Switch } from "@/app/components/ui/switch";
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
 * O diálogo "Criar canal": o nome com o `#` fixo, que se ajusta à regra da API a cada tecla, o
 * Tópico e o Switch "Tornar privado". O `client_id` nasce com o diálogo e vale até ele fechar: a nova tentativa depois de uma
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
  const privateId = useId();
  const privateHintId = `${privateId}-hint`;
  const [clientId] = useState(() => crypto.randomUUID());
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [error, setError] = useState<CreateError | null>(null);
  const takenName = error?.kind === "name_taken" ? error.name : null;
  const nameInputRef = useRef<HTMLInputElement>(null);
  const isComposingRef = useRef(false);
  // Onde o cursor deve ficar depois do ajuste do nome; o React devolve o cursor ao fim quando o
  // valor muda (ou volta ao que era, se o caractere foi recusado).
  const cursorRef = useRef<number | null>(null);
  const [, setAdjustCount] = useState(0);

  useLayoutEffect(() => {
    if (cursorRef.current !== null) {
      nameInputRef.current?.setSelectionRange(cursorRef.current, cursorRef.current);
      cursorRef.current = null;
    }
  });

  /** Ajusta o nome à regra da API e mantém o cursor onde a Pessoa digitou, mesmo no meio do texto. */
  function adjustName(input: HTMLInputElement) {
    const raw = input.value;
    const cursor = input.selectionStart ?? raw.length;
    const adjusted = normalizeChannelNameInput(raw);
    cursorRef.current = Math.min(normalizeChannelNameInput(raw.slice(0, cursor)).length, adjusted.length);
    setName(adjusted);
    // Força a renderização que devolve o cursor, também quando o caractere recusado não muda o nome.
    setAdjustCount((count) => count + 1);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || !isValidChannelName(name)) {
      return;
    }
    onSubmittingChange(true);
    setError(null);
    try {
      const result = await createChannelAction({ name, topic, clientId, isPrivate });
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
              ref={nameInputRef}
              id={nameId}
              value={name}
              onChange={(event) => {
                setError((current) => (current?.kind === "name_taken" ? null : current));
                if (isComposingRef.current) {
                  // Na composição (tecla morta, IME) o texto parcial passa como está: normalizar
                  // agora cancelaria a composição. O ajuste vem no `compositionend`.
                  setName(event.currentTarget.value);
                  return;
                }
                adjustName(event.currentTarget);
              }}
              onCompositionStart={() => {
                isComposingRef.current = true;
              }}
              onCompositionEnd={(event) => {
                isComposingRef.current = false;
                adjustName(event.currentTarget);
              }}
              aria-invalid={takenName ? true : undefined}
              aria-describedby={takenName ? fieldErrorId(nameId) : hintId}
              autoComplete="off"
              spellCheck={false}
              className="pl-8"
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
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col">
            <label htmlFor={privateId} className="text-body font-bold text-fg">
              Tornar privado
            </label>
            <p id={privateHintId} className="text-small text-fg-muted">
              Só pessoas convidadas veem e participam de um canal privado.
            </p>
          </div>
          <Switch id={privateId} checked={isPrivate} onCheckedChange={setIsPrivate} aria-describedby={privateHintId} />
        </div>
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
