import { MessageSquareOff } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/app/components/ui/empty-state";

/** "Conversa / Não encontrada": o endereço não existe ou a Pessoa não é Membro. */
export default function ConversationNotFound() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <EmptyState
        icon={MessageSquareOff}
        title="Conversa não encontrada"
        description="Ela não existe ou você não tem acesso a ela."
      >
        <Link
          href="/"
          className="inline-flex h-9 items-center justify-center rounded-control bg-primary px-4 font-bold text-on-primary hover:bg-primary-hover active:bg-primary-active"
        >
          Voltar ao início
        </Link>
      </EmptyState>
    </div>
  );
}
