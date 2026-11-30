import type { LucideIcon } from "lucide-react";
import { cn } from "@/app/utils/cn";

type EmptyStateProps = {
  title: string;
  description?: string;
  icon?: LucideIcon;
  /** Versão de `py-6`, para áreas pequenas. */
  compact?: boolean;
  /** Ação opcional, como um botão. */
  children?: React.ReactNode;
};

/** Estado vazio: ícone num quadro de 48, título, descrição e ação opcionais. */
export function EmptyState({ title, description, icon: Icon, compact, children }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center gap-1 text-center", compact ? "py-6" : "py-10")}>
      {Icon && (
        <div className="mb-2 flex size-12 items-center justify-center rounded-card bg-surface-inset text-fg-muted">
          <Icon size={24} aria-hidden />
        </div>
      )}
      <h2 className="text-title font-black text-fg">{title}</h2>
      {description && <p className="text-body text-fg-muted">{description}</p>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}
