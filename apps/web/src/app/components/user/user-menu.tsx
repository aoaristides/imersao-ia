"use client";

import { LogOut } from "lucide-react";
import { useTransition } from "react";
import { logoutAction } from "@/app/actions/logout";
import { Avatar } from "@/app/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/app/components/ui/dropdown-menu";
import { initials } from "@/app/utils/initials";

type UserMenuProps = { person: { id: string; name: string } };

/** Menu do avatar, no Rail: o cabeçalho com a Pessoa e, por ora, só "Sair do Full Cycle". */
export function UserMenu({ person }: UserMenuProps) {
  const [isPending, startTransition] = useTransition();
  const personInitials = initials(person.name);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="rounded-item focus-visible:outline-2">
        {/* O nome acessível sai do conteúdo ("Menu de" + nome do avatar), sem `aria-label`, que o axe recusa por não conter o texto visível (as iniciais). */}
        <span className="sr-only">Menu de </span>
        <Avatar personId={person.id} initials={personInitials} label={person.name} />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" align="end">
        <div className="flex items-center gap-3 px-4 pb-1">
          <Avatar personId={person.id} initials={personInitials} label={person.name} />
          <span className="truncate font-bold">{person.name}</span>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={isPending}
          onSelect={() => startTransition(() => logoutAction())}
        >
          <LogOut size={16} aria-hidden />
          Sair do Full Cycle
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
