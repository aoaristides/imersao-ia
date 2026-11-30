"use client";

import { cva, type VariantProps } from "class-variance-authority";
import type { LucideIcon } from "lucide-react";
import { Tooltip } from "radix-ui";
import { cn } from "@/app/utils/cn";

const iconButtonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-control transition-colors duration-100 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      tone: {
        default: "text-fg-muted hover:bg-surface-inset hover:text-fg",
        sidebar: "text-sidebar-fg hover:bg-sidebar-hover hover:text-sidebar-fg-strong",
        primary: "bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-active",
      },
      size: { sm: "size-7", md: "size-9" },
    },
    defaultVariants: { tone: "default", size: "sm" },
  },
);

type IconButtonProps = Omit<React.ComponentProps<"button">, "children" | "aria-label"> &
  VariantProps<typeof iconButtonVariants> & {
    icon: LucideIcon;
    /** Obrigatório: vira o tooltip e o `aria-label`. */
    label: string;
  };

/** Botão só com ícone de 18 px. O `label` é o tooltip (atraso de 400 ms) e o nome acessível. */
export function IconButton({ icon: Icon, label, tone, size, className, ...props }: IconButtonProps) {
  return (
    <Tooltip.Provider delayDuration={400}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <button
            type="button"
            aria-label={label}
            className={cn(iconButtonVariants({ tone, size }), className)}
            {...props}
          >
            <Icon size={18} aria-hidden />
          </button>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            sideOffset={6}
            className="z-50 rounded-control bg-fg px-2 py-1 text-caption text-fg-inverse shadow-2"
          >
            {label}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}
