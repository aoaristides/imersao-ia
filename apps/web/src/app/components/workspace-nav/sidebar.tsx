/** Barra lateral: na F01, só o cabeçalho com o nome do workspace. */
export function Sidebar() {
  return (
    <aside
      aria-label="Workspace"
      className="w-sidebar shrink-0 bg-sidebar text-sidebar-fg-strong"
    >
      <header className="flex h-header items-center border-b border-sidebar-border px-4">
        <h1 className="text-title font-black">Full Cycle</h1>
      </header>
    </aside>
  );
}
