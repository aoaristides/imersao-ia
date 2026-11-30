import { Skeleton } from "@/app/components/ui/skeleton";

const LINE_WIDTHS = ["96px", "144px", "112px", "160px", "128px", "144px", "112px"];

/** "Barra lateral / Carregando": linhas de esqueleto de 8 px, a 16 px uma da outra, no tom da barra. */
export function SidebarSkeleton() {
  return (
    <div role="status" aria-label="Carregando suas conversas" className="flex flex-col gap-4 px-4 py-5">
      {LINE_WIDTHS.map((width, index) => (
        <Skeleton key={index} className="h-2 bg-sidebar-hover" style={{ width }} />
      ))}
    </div>
  );
}
