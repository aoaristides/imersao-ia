import { RetryButton } from "@/app/components/ui/retry-button";

/** "Barra lateral / Erro": a lista de Conversas falhou; o resto do shell segue de pé. */
export function SidebarError() {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 px-5 py-4 text-small text-sidebar-fg">
      <p>Não foi possível carregar suas conversas.</p>
      <RetryButton className="border-sidebar-fg/50 bg-transparent text-sidebar-fg-strong hover:bg-sidebar-hover" />
    </div>
  );
}
