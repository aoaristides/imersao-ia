import { Hash } from "lucide-react";
import Link from "next/link";

type SidebarRowProps = { href: string; name: string };

/** Linha de um Canal na barra lateral: `#` e nome, `h-7`, `rounded-item`. */
export function SidebarRow({ href, name }: SidebarRowProps) {
  return (
    <Link
      href={href}
      className="flex h-7 items-center gap-2 rounded-item px-2 text-body text-sidebar-fg hover:bg-sidebar-hover hover:text-sidebar-fg-strong"
    >
      <Hash size={16} aria-hidden className="shrink-0" />
      <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{name}</span>
    </Link>
  );
}
