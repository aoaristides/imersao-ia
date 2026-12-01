"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChannelIcon } from "@/app/components/conversation/channel-icon";
import type { ConversationKind } from "@/app/services/chat-api";
import { cn } from "@/app/utils/cn";

type SidebarRowProps = { href: string; name: string; kind: ConversationKind };

/**
 * Linha de um Canal na barra lateral: `#` (ou cadeado, no Canal privado) e nome, `h-7`, `rounded-item`. Quando o endereço atual é o
 * da Conversa, a linha fica ativa (`aria-current="page"`); lê o segmento da rota, então acompanha
 * a troca de Canal e o voltar e avançar do navegador.
 */
export function SidebarRow({ href, name, kind }: SidebarRowProps) {
  const isActive = usePathname() === href;

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "flex h-11 items-center gap-2 rounded-item px-2 text-body md:h-7",
        isActive
          ? "bg-sidebar-active text-sidebar-on-active"
          : "text-sidebar-fg hover:bg-sidebar-hover hover:text-sidebar-fg-strong",
      )}
    >
      <ChannelIcon kind={kind} size={16} className="shrink-0" />
      <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{name}</span>
    </Link>
  );
}
