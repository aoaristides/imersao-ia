import { cn } from "@/app/utils/cn";

/** Campo de texto de várias linhas. O estado inválido vem de `aria-invalid`. */
export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "min-h-20 w-full resize-none rounded-control border border-border-strong bg-surface px-3 py-2 text-body text-fg placeholder:text-fg-muted transition-colors duration-100",
        "focus-visible:border-focus focus-visible:ring-4 focus-visible:ring-focus/30 focus-visible:outline-none",
        "aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/25",
        "disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
