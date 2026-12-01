"use client";

import { SendHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { IconButton } from "@/app/components/ui/icon-button";
import { Textarea } from "@/app/components/ui/textarea";
import { canSendText, charactersOverLimit, normalizeMessageText } from "@/app/utils/message-text";

type MessageComposerProps = {
  /** Sem o nome (a Conversa ainda não carregou), o texto de apoio é só "Mensagem". */
  channelName?: string;
  /** Põe a Mensagem na fila de envio, com o texto sem as pontas. A caixa esvazia em seguida. */
  onSend?: (body: string) => void;
  /** Chamada a cada mudança do texto da caixa, inclusive quando ela esvazia ao enviar. */
  onTextChange?: (text: string) => void;
  /** Enquanto o histórico não está pronto: a caixa e o botão ficam desabilitados e sem foco. */
  disabled?: boolean;
};

/**
 * Caixa de mensagem: Enter envia (fora da composição de IME), Shift+Enter quebra a linha, e o
 * botão fica desabilitado com o texto vazio ou acima do limite, que mostra quantos caracteres
 * passaram. O foco vai para ela ao abrir e continua nela depois de enviar.
 */
export function MessageComposer({ channelName, onSend, onTextChange, disabled }: MessageComposerProps) {
  const [text, setText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const canSend = !disabled && canSendText(text);
  const overLimit = charactersOverLimit(text);
  const label = channelName ? `Mensagem para #${channelName}` : "Mensagem";

  useEffect(() => {
    if (!disabled) {
      textareaRef.current?.focus();
    }
  }, [disabled]);

  function submit() {
    if (!canSend) {
      return;
    }
    onSend?.(normalizeMessageText(text));
    setText("");
    onTextChange?.("");
    textareaRef.current?.focus();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <div className="shrink-0 px-5 pb-5">
      <div className="rounded-card border border-border-strong bg-surface focus-within:border-focus focus-within:ring-4 focus-within:ring-focus/30">
        <Textarea
          ref={textareaRef}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            onTextChange?.(event.target.value);
          }}
          onKeyDown={handleKeyDown}
          placeholder={label}
          aria-label={label}
          disabled={disabled}
          aria-invalid={overLimit > 0 || undefined}
          rows={1}
          className="max-h-60 min-h-10 border-0 bg-transparent focus-visible:ring-0"
        />
        <div className="flex items-center justify-end gap-3 px-2 pb-2">
          {overLimit > 0 ? (
            <p role="status" className="text-caption text-danger-fg">
              {overLimit} {overLimit === 1 ? "caractere acima do limite" : "caracteres acima do limite"}
            </p>
          ) : (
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
          )}
          <IconButton
            icon={SendHorizontal}
            label="Enviar mensagem"
            tone={canSend ? "primary" : "default"}
            disabled={!canSend}
            onClick={submit}
          />
        </div>
      </div>
    </div>
  );
}
