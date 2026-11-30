import { MessageComposer } from "@/app/components/conversation/message-composer";
import { RetryButton } from "@/app/components/ui/retry-button";

type HistoryErrorProps = {
  /** Sem o nome (a Conversa não carregou), a caixa de mensagem fica só com "Mensagem". */
  channelName?: string;
};

/**
 * "Conversa / Erro ao carregar": a Conversa ou a primeira página do histórico falhou. "Tentar de
 * novo" refaz a renderização da rota. A caixa de mensagem fica desabilitada, sem histórico para
 * receber a Mensagem enviada.
 */
export function HistoryError({ channelName }: HistoryErrorProps) {
  return (
    <>
      <div role="alert" className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-5">
        <p className="text-body text-fg">Não foi possível carregar as mensagens desta conversa.</p>
        <RetryButton />
      </div>
      <MessageComposer channelName={channelName} disabled />
    </>
  );
}
