"use client";

import { X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { IconButton } from "@/app/components/ui/icon-button";
import { cn } from "@/app/utils/cn";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

type DialogContentProps = Omit<React.ComponentProps<typeof DialogPrimitive.Content>, "title"> & {
  /** O título do diálogo, que também é o nome acessível. */
  title: string;
  /** Texto de apoio abaixo do título. */
  description: string;
  /** Mantém a descrição só para o leitor de tela, quando o desenho do diálogo não a mostra. */
  isDescriptionHidden?: boolean;
};

/**
 * Conteúdo do Dialog do design system: largura máxima de 512 px, `rounded-card`, `shadow-3`, camada
 * `z-50` sobre o overlay `z-40`. O botão X fica no canto, mas depois do conteúdo na ordem do DOM:
 * o Radix põe o foco no primeiro elemento focável, e ele deve ser o primeiro campo.
 */
export function DialogContent({
  title,
  description,
  isDescriptionHidden,
  className,
  children,
  ...props
}: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-40 animate-fade-in bg-surface-overlay" />
      <DialogPrimitive.Content
        className={cn(
          "fixed inset-x-4 top-1/2 z-50 mx-auto max-w-lg -translate-y-1/2 animate-pop-in rounded-card bg-surface-raised p-5 text-fg shadow-3 outline-none",
          className,
        )}
        {...props}
      >
        <DialogPrimitive.Title className="pr-10 text-title font-black text-fg">{title}</DialogPrimitive.Title>
        <DialogPrimitive.Description className={cn("pr-10 text-small text-fg-muted", isDescriptionHidden && "sr-only")}>
          {description}
        </DialogPrimitive.Description>
        {children}
        <DialogPrimitive.Close asChild>
          <IconButton icon={X} label="Fechar" className="absolute top-4 right-4" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
