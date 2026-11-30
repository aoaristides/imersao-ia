import { cn } from "@/app/utils/cn";

/** Campo de texto de uma linha. O estado inválido vem de `aria-invalid`. */
export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-9 w-full rounded-control border border-border-strong bg-surface px-3 text-body text-fg placeholder:text-fg-muted transition-colors duration-100",
        "focus-visible:border-focus focus-visible:ring-4 focus-visible:ring-focus/30 focus-visible:outline-none",
        "aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/25",
        "disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
