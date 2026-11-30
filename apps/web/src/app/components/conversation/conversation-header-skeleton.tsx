import { OpenNavigationButton } from "@/app/components/workspace-nav/navigation-drawer";
import { Skeleton } from "@/app/components/ui/skeleton";

/** Cabeçalho da Conversa em esqueleto, enquanto o nome ainda não chegou. */
export function ConversationHeaderSkeleton() {
  return (
    <header className="flex h-header shrink-0 items-center gap-3 border-b border-border-subtle px-5">
      <OpenNavigationButton />
      <Skeleton className="h-5 w-40" />
    </header>
  );
}
