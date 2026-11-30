/** O divisor de dia: uma linha com o rótulo ("Hoje", "Ontem", "3 de novembro") numa pílula (DayDivider). */
export function DayDivider({ label }: { label: string }) {
  return (
    <div className="relative flex items-center justify-center px-5 py-2">
      <span aria-hidden className="absolute inset-x-0 top-1/2 border-t border-border-subtle" />
      <span className="relative rounded-pill border border-border bg-surface px-3 py-0.5 text-small font-black text-fg">
        {label}
      </span>
    </div>
  );
}
