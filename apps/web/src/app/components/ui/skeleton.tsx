import { cn } from "@/app/utils/cn";

/** Bloco de esqueleto: pulsa, e só some do movimento com `prefers-reduced-motion`. Decorativo. */
export function Skeleton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div
      aria-hidden
      className={cn("rounded-pill bg-surface-inset motion-safe:animate-pulse", className)}
      style={style}
    />
  );
}
