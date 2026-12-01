import { ArrowDown } from "lucide-react";

type NewMessagesPillProps = {
  /** Leva a lista ao fim. */
  onClick: () => void;
};

/**
 * A pílula "Novas mensagens", sobre o fim da lista: aparece quando chega uma Mensagem e a Pessoa
 * lê mais acima. A faixa que a centraliza não pega cliques, para não cobrir as Mensagens; o
 * `pop-in` anima o botão, e não a faixa, porque a escala dele não pode desfazer o centro.
 */
export function NewMessagesPill({ onClick }: NewMessagesPillProps) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center">
      <button
        type="button"
        onClick={onClick}
        className="pointer-events-auto flex h-7 animate-pop-in items-center gap-2 rounded-pill bg-primary px-3 text-small font-bold text-on-primary shadow-2 hover:bg-primary-hover active:bg-primary-active"
      >
        <ArrowDown size={14} aria-hidden />
        Novas mensagens
      </button>
    </div>
  );
}
