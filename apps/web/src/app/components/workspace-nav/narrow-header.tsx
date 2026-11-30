import { OpenNavigationButton } from "@/app/components/workspace-nav/navigation-drawer";

/** Cabeçalho das telas sem Conversa (Home vazia e erro da lista): só o botão da gaveta, abaixo de `md`. */
export function NarrowHeader() {
  return (
    <header className="flex h-header shrink-0 items-center border-b border-border-subtle px-5 md:hidden">
      <OpenNavigationButton />
    </header>
  );
}
