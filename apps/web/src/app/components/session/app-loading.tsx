import { Spinner } from "@/app/components/ui/spinner";

/** "Portas / Carregando o app": tela cheia com o spinner centralizado, enquanto a Sessão é conferida. */
export function AppLoading() {
  return (
    <div
      role="status"
      aria-label="Carregando o app"
      className="flex h-dvh items-center justify-center bg-surface text-fg-muted"
    >
      <Spinner />
    </div>
  );
}
