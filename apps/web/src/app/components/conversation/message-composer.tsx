"use client";

import { SendHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { IconButton } from "@/app/components/ui/icon-button";
import { Textarea } from "@/app/components/ui/textarea";

type MessageComposerProps = {
  channelName: string;
  /** Envia o texto; devolve `true` quando a Mensagem foi gravada (a caixa então esvazia). */
  onSend: (body: string) => Promise<boolean>;
  /** Aviso de falha do último envio, mostrado abaixo da caixa. */
  errorMessage?: string | null;
};

/**
 * Caixa de mensagem: Enter envia (fora da composição de IME), Shift+Enter quebra a linha, e o
 * botão fica desabilitado com o texto vazio. O foco vai para ela ao abrir.
 */
export function MessageComposer({ channelName, onSend, errorMessage }: MessageComposerProps) {
  const [text, setText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const canSend = text.trim() !== "" && !isSending;

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  async function submit() {
    if (!canSend) {
      return;
    }
    setIsSending(true);
    const sent = await onSend(text);
    setIsSending(false);
    if (sent) {
      setText("");
    }
    textareaRef.current?.focus();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    }
  }

  return (
    <div className="shrink-0 px-5 pb-5">
      <div className="rounded-card border border-border-strong bg-surface focus-within:border-focus focus-within:ring-4 focus-within:ring-focus/30">
        <Textarea
          ref={textareaRef}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={`Mensagem para #${channelName}`}
          aria-label={`Mensagem para #${channelName}`}
          rows={1}
          className="max-h-60 min-h-10 border-0 bg-transparent focus-visible:ring-0"
        />
        <div className="flex items-center justify-end gap-3 px-2 pb-2">
          <p className="hidden items-center gap-1 text-caption text-fg-muted sm:flex">
            <kbd className="rounded-control border border-border bg-surface-subtle px-1 font-sans">
              Shift
            </kbd>
            <span aria-hidden>+</span>
            <kbd className="rounded-control border border-border bg-surface-subtle px-1 font-sans">
              Enter
            </kbd>
            para nova linha
          </p>
          <IconButton
            icon={SendHorizontal}
            label="Enviar mensagem"
            tone={canSend ? "primary" : "default"}
            disabled={!canSend}
            onClick={() => void submit()}
          />
        </div>
      </div>
      {errorMessage && (
        <p role="alert" className="mt-2 text-small text-danger-fg">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
