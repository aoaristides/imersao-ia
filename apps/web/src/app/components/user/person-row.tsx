import { Avatar } from "@/app/components/ui/avatar";
import type { PersonOption } from "@/app/services/chat-api";
import { cn } from "@/app/utils/cn";

type PersonRowProps = {
  person: PersonOption;
  /** Com ele, a linha é um botão (escolher a Pessoa); sem ele, é só uma linha. */
  onSelect?: () => void;
  /** Texto depois do nome, como "(você)". */
  suffix?: string;
};

/** A linha de uma Pessoa: o avatar de iniciais e o nome. */
export function PersonRow({ person, onSelect, suffix }: PersonRowProps) {
  const content = (
    <>
      <Avatar personId={person.id} initials={person.initials} label={person.name} size="md" />
      <span className="min-w-0 truncate text-body font-bold text-fg">
        {person.name}
        {suffix && <span className="font-normal text-fg-muted"> {suffix}</span>}
      </span>
    </>
  );
  const className = "flex h-12 w-full items-center gap-3 rounded-item px-2 text-left";

  if (!onSelect) {
    return <div className={className}>{content}</div>;
  }
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(className, "transition-colors duration-100 hover:bg-surface-subtle focus-visible:bg-surface-subtle")}
    >
      {content}
    </button>
  );
}
