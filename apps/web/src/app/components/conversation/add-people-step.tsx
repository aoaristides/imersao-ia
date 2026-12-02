"use client";

import { Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { addMembersAction } from "@/app/actions/add-members";
import { Button } from "@/app/components/ui/button";
import { DialogClose, DialogContent } from "@/app/components/ui/dialog";
import { Input } from "@/app/components/ui/input";
import { PersonRow } from "@/app/components/user/person-row";
import type { PersonOption } from "@/app/services/chat-api";
import { sessionExpiredPathFor } from "@/app/utils/return-path";

/** Espera da busca de Pessoas (LLD, "Valores e configuração"): sem digitar por tanto tempo antes de buscar. */
const PEOPLE_SEARCH_DEBOUNCE_MS = 200;

const ADD_FAILURE_MESSAGE = "Não foi possível adicionar as pessoas. Tente de novo.";
const SEARCH_FAILURE_MESSAGE = "Não foi possível buscar as pessoas. Tente de novo.";

/** A contagem que o leitor de tela anuncia quando uma busca termina. */
function foundCountMessage(count: number): string {
  return count === 1 ? "1 pessoa encontrada" : `${count} pessoas encontradas`;
}

type AddPeopleStepProps = {
  /** O Canal privado a que as Pessoas serão adicionadas. */
  conversation: { id: string; name: string | null };
  isSubmitting: boolean;
  /** O texto do botão secundário: "Pular" na criação do Canal, "Voltar" na lista de Membros. */
  secondaryLabel: string;
  onSubmittingChange: (isSubmitting: boolean) => void;
  /** Chamada quando a adição deu certo, com a quantidade de Membros que o Canal passou a ter. */
  onAdded: (memberCount: number) => void;
  /** Ao fechar, o Radix devolve o foco a quem abriu; quem chama pode impedir. */
  onCloseAutoFocus: (event: Event) => void;
};

/**
 * O passo "Adicionar pessoas": busca Pessoas pelo nome (depois da espera da busca, descartando a
 * resposta de uma busca mais antiga), mostra as escolhidas acima dos resultados, cada uma com o
 * botão de tirar, e confirma por `addMembers`. "Pular", Esc e o X fecham o diálogo sem adicionar
 * (quem abriu o diálogo decide o que fazer ao fechar). Na falha, fica aberto com as escolhidas.
 * Serve à criação do Canal e, depois, à lista de Membros.
 */
export function AddPeopleStep({
  conversation,
  isSubmitting,
  secondaryLabel,
  onSubmittingChange,
  onAdded,
  onCloseAutoFocus,
}: AddPeopleStepProps) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PersonOption[] | null>(null);
  const [chosen, setChosen] = useState<PersonOption[]>([]);
  const [hasSearchFailed, setHasSearchFailed] = useState(false);
  const [hasAddFailed, setHasAddFailed] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  // Contador de buscas: só a resposta da última vale.
  const searchCountRef = useRef(0);
  const isFirstSearchRef = useRef(true);
  const conversationId = conversation.id;

  useEffect(() => {
    const delay = isFirstSearchRef.current ? 0 : PEOPLE_SEARCH_DEBOUNCE_MS;
    isFirstSearchRef.current = false;
    const timer = setTimeout(async () => {
      const searchNumber = ++searchCountRef.current;
      try {
        const params = new URLSearchParams({ q: query, not_member_of: conversationId });
        const response = await fetch(`/api/people?${params.toString()}`);
        if (searchNumber !== searchCountRef.current) {
          return;
        }
        if (response.status === 401) {
          window.location.assign(sessionExpiredPathFor(window.location.pathname + window.location.search));
          return;
        }
        if (!response.ok) {
          throw new Error(`Falha na busca (${response.status}).`);
        }
        const body = (await response.json()) as { people: PersonOption[] };
        if (searchNumber === searchCountRef.current) {
          setResults(body.people);
          setHasSearchFailed(false);
        }
      } catch {
        if (searchNumber === searchCountRef.current) {
          setHasSearchFailed(true);
        }
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [query, conversationId]);

  const chosenIds = new Set(chosen.map((person) => person.id));
  const visibleResults = (results ?? []).filter((person) => !chosenIds.has(person.id));
  const hasNoResults = results !== null && !hasSearchFailed && results.length === 0;

  function choose(person: PersonOption) {
    setChosen((current) => (current.some((item) => item.id === person.id) ? current : [...current, person]));
    setHasAddFailed(false);
    searchInputRef.current?.focus();
  }

  function unchoose(person: PersonOption) {
    setChosen((current) => current.filter((item) => item.id !== person.id));
    setHasAddFailed(false);
    searchInputRef.current?.focus();
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || chosen.length === 0) {
      return;
    }
    onSubmittingChange(true);
    setHasAddFailed(false);
    try {
      const result = await addMembersAction({ conversationId, personIds: chosen.map((person) => person.id) });
      if (result.kind === "ok") {
        onAdded(result.memberCount);
      } else if (result.kind === "unauthenticated") {
        window.location.assign(sessionExpiredPathFor(window.location.pathname + window.location.search));
      } else {
        setHasAddFailed(true);
      }
    } catch {
      // Rede fora do ar ou servidor que não respondeu: a Server Action lança.
      setHasAddFailed(true);
    } finally {
      onSubmittingChange(false);
    }
  }

  return (
    <DialogContent
      title={`Adicionar pessoas ao #${conversation.name ?? ""}`}
      description="Só quem está no canal vê as mensagens dele."
      onCloseAutoFocus={onCloseAutoFocus}
    >
      <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
        <div className="relative">
          <Search
            size={16}
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-muted"
          />
          <Input
            ref={searchInputRef}
            id={searchId}
            type="search"
            aria-label="Buscar por nome"
            placeholder="Buscar por nome"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            className="pl-9 [&::-webkit-search-cancel-button]:appearance-none"
          />
        </div>
        {chosen.length > 0 && (
          <ul aria-label="Pessoas escolhidas" className="flex flex-wrap gap-2">
            {chosen.map((person) => (
              <li
                key={person.id}
                className="inline-flex h-7 items-center gap-1 rounded-control bg-surface-inset pr-1 pl-2 text-small font-bold text-fg"
              >
                {person.name}
                <button
                  type="button"
                  aria-label={`Tirar ${person.name}`}
                  onClick={() => unchoose(person)}
                  className="inline-flex size-5 items-center justify-center rounded-control text-fg-muted transition-colors duration-100 hover:bg-surface-subtle hover:text-fg"
                >
                  <X size={14} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        {visibleResults.length > 0 && (
          <ul aria-label="Resultados da busca" className="flex max-h-60 flex-col overflow-y-auto">
            {visibleResults.map((person) => (
              <li key={person.id}>
                <PersonRow person={person} onSelect={() => choose(person)} />
              </li>
            ))}
          </ul>
        )}
        {/* A região existe desde o início, para o leitor de tela anunciar o que entra nela. O texto só
            muda quando uma busca termina (depois da espera), e não a cada tecla. */}
        <div role="status" className={hasNoResults ? "py-2 text-body text-fg-muted" : "sr-only"}>
          {hasNoResults && "Ninguém encontrado com esse nome."}
          {results !== null && results.length > 0 && !hasSearchFailed && foundCountMessage(results.length)}
        </div>
        {hasSearchFailed && (
          <p role="alert" className="text-small text-danger-fg">
            {SEARCH_FAILURE_MESSAGE}
          </p>
        )}
        {hasAddFailed && (
          <p role="alert" className="text-small text-danger-fg">
            {ADD_FAILURE_MESSAGE}
          </p>
        )}
        <div className="mt-1 flex justify-end gap-2">
          <DialogClose asChild>
            <Button type="button" variant="secondary" disabled={isSubmitting}>
              {secondaryLabel}
            </Button>
          </DialogClose>
          <Button type="submit" loading={isSubmitting} disabled={chosen.length === 0}>
            Adicionar
          </Button>
        </div>
      </form>
    </DialogContent>
  );
}
