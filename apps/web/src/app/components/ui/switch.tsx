"use client";

import { Switch as SwitchPrimitive } from "radix-ui";
import { cn } from "@/app/utils/cn";

/**
 * Switch do design system (Radix Switch): trilho de 40 × 24 com `rounded-pill`, cinza desligado
 * (`border-strong`) e verde ligado (`primary`), e o polegar de 20 em `on-primary`, com 2 de folga (`p-0.5`). Liga e desliga por
 * clique e Espaço, o foco é o contorno global (`:focus-visible`), e o rótulo vem de um `<label htmlFor>` ou de `aria-labelledby`.
 */
export function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "relative h-6 w-10 shrink-0 cursor-pointer rounded-pill bg-border-strong p-0.5 transition-colors duration-100",
        "data-[state=checked]:bg-primary",
        "disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-5 rounded-pill bg-on-primary shadow-1 transition-transform duration-100 data-[state=checked]:translate-x-4" />
    </SwitchPrimitive.Root>
  );
}
