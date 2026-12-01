"use client";

import { Switch as SwitchPrimitive } from "radix-ui";
import { cn } from "@/app/utils/cn";

/**
 * Switch do design system (Radix Switch): trilho de 40 × 24 com `rounded-pill`, cinza desligado
 * (`border-strong`) e verde ligado (`primary`), e o polegar de 20 em `on-primary`. Liga e desliga por clique,
 * Espaço e Enter, e o rótulo vem de um `<label htmlFor>` ou de `aria-labelledby`.
 */
export function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "relative h-6 w-10 shrink-0 cursor-pointer rounded-pill bg-border-strong transition-colors duration-100",
        "data-[state=checked]:bg-primary",
        "focus-visible:ring-4 focus-visible:ring-focus/30 focus-visible:outline-none",
        "disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-5 translate-x-0.5 rounded-pill bg-on-primary shadow-1 transition-transform duration-100 data-[state=checked]:translate-x-[18px]" />
    </SwitchPrimitive.Root>
  );
}
