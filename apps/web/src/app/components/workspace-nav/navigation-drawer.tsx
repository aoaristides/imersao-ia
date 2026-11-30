"use client";

import { Menu } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { IconButton } from "@/app/components/ui/icon-button";

type NavigationDrawerProps = {
  /** O Rail e a barra lateral, renderizados no servidor. */
  rail: React.ReactNode;
  sidebar: React.ReactNode;
  /** O resto do shell, onde ficam os botões que abrem a gaveta. */
  children: React.ReactNode;
};

/**
 * O Rail e a barra lateral: em linha em `md` (768 px) ou mais; abaixo disso, numa gaveta (Dialog do
 * Radix) que só monta enquanto está aberta. Ela fecha pelo Esc, pelo clique fora e ao escolher um
 * link, e o foco volta ao botão que a abriu.
 */
export function NavigationDrawer({ rail, sidebar, children }: NavigationDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
      <div className="hidden md:flex">
        {rail}
        {sidebar}
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-30 animate-fade-in bg-surface-overlay md:hidden" />
        <Dialog.Content
          aria-describedby={undefined}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a")) {
              setIsOpen(false);
            }
          }}
          className="fixed inset-y-0 left-0 z-40 flex animate-fade-in shadow-3 outline-none md:hidden"
        >
          <Dialog.Title className="sr-only">Navegação</Dialog.Title>
          {rail}
          {sidebar}
        </Dialog.Content>
      </Dialog.Portal>
      {children}
    </Dialog.Root>
  );
}

/** Botão "Abrir navegação", só abaixo de `md`: abre a gaveta. Vai no começo do cabeçalho de cada tela. */
export function OpenNavigationButton() {
  return (
    <Dialog.Trigger asChild>
      <IconButton icon={Menu} label="Abrir navegação" size="md" className="md:hidden" />
    </Dialog.Trigger>
  );
}
