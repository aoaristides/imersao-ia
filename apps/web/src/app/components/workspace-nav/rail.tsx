import { House } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/app/components/ui/avatar";
import { initials } from "@/app/utils/initials";

type RailProps = { person: { id: string; name: string } };

/** Trilho de seções, à esquerda: o "FC", o Início e o avatar da Pessoa. */
export function Rail({ person }: RailProps) {
  return (
    <nav
      aria-label="Seções"
      className="flex w-rail shrink-0 flex-col items-center bg-chrome px-2 py-3"
    >
      <div
        aria-hidden
        className="flex size-9 items-center justify-center rounded-item bg-sidebar-fg-strong text-small font-black text-chrome"
      >
        FC
      </div>
      <ul className="mt-5 flex flex-col items-center gap-3">
        <li>
          <Link
            href="/"
            aria-current="page"
            className="flex flex-col items-center gap-2.5 rounded-item px-1 py-1 text-sidebar-fg-strong"
          >
            <House size={24} aria-hidden />
            <span className="text-caption text-sidebar-fg">Início</span>
          </Link>
        </li>
      </ul>
      <div className="mt-auto">
        <Avatar personId={person.id} initials={initials(person.name)} label={person.name} />
      </div>
    </nav>
  );
}
