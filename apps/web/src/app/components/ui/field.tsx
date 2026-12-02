type FieldProps = {
  /** O `id` do controle: liga o rótulo e a mensagem a ele. */
  id: string;
  label: React.ReactNode;
  /** Mensagem de erro, abaixo do controle; o controle aponta para ela por `aria-describedby`. */
  error?: string;
  children: React.ReactNode;
};

/** Rótulo, controle e mensagem de erro. */
export function Field({ id, label, error, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-body font-bold text-fg">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-small text-danger-fg">
          {error}
        </p>
      )}
    </div>
  );
}

/** O `id` da mensagem de erro de um Field, para o `aria-describedby` do controle. */
export function fieldErrorId(id: string): string {
  return `${id}-error`;
}
