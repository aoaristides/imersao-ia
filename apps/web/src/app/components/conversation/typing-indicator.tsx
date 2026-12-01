import type { Typer } from "@/app/utils/typing";
import { typingLabel } from "@/app/utils/typing";

type TypingIndicatorProps = {
  /** Quem está digitando, em ordem de chegada; vazia, a linha fica reservada e sem texto. */
  typers: Typer[];
};

/**
 * A linha do "digitando", acima da caixa de mensagem ("Conversa / Lista / Digitando"). Tem sempre
 * a mesma altura, com ou sem texto, para o aviso não mover a lista nem a caixa. Não é região
 * `aria-live`: o aviso muda a cada tecla dos outros e não deve ser anunciado.
 */
export function TypingIndicator({ typers }: TypingIndicatorProps) {
  return (
    <div className="h-5 shrink-0 truncate px-5 text-caption text-fg-muted" data-testid="typing-indicator">
      {typingLabel(typers)}
    </div>
  );
}
