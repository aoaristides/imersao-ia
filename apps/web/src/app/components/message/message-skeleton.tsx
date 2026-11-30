import { cn } from "@/app/utils/cn";

const BAR = "rounded-pill bg-surface-inset motion-safe:animate-pulse";

/** Esqueleto de uma Mensagem: o avatar, a barra do nome e a do texto, com a largura do texto (MessageSkeleton). */
export function MessageSkeleton({ bodyWidth }: { bodyWidth: string }) {
  return (
    <div aria-hidden className="flex gap-2 px-5 py-2">
      <div className={cn("size-9 shrink-0 rounded-item bg-surface-inset motion-safe:animate-pulse")} />
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
        <div className={cn(BAR, "h-2.5 w-32")} />
        <div className={cn(BAR, "h-2.5 max-w-full")} style={{ width: bodyWidth }} />
      </div>
    </div>
  );
}
