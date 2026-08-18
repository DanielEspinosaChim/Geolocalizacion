import { Pencil } from 'lucide-react';
import { useState } from 'react';

/** Celda de select inline: muestra texto con lápiz en hover, abre select al hacer click. */
export function CeldaSelect({
  valor,
  opciones,
  onCambiar,
}: {
  valor: string;
  opciones: readonly string[];
  onCambiar: (nuevo: string) => void;
}) {
  const [editando, setEditando] = useState(false);

  if (editando) {
    return (
      <select
        value={valor}
        onChange={(ev) => {
          onCambiar(ev.target.value);
          setEditando(false);
        }}
        onBlur={() => setEditando(false)}
        className="rounded-control border border-primary bg-surface px-2 py-1 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-primary"
      >
        <option value="">—</option>
        {opciones.map((g) => (
          <option key={g} value={g}>
            {g}
          </option>
        ))}
      </select>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditando(true)}
      className="group flex items-center gap-1.5 text-left"
      title="Click para editar"
    >
      <span className="text-sm">
        {valor || <span className="text-fg-subtle">—</span>}
      </span>
      <Pencil className="h-3 w-3 shrink-0 text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
    </button>
  );
}

/** Celda de texto editable inline con lápiz visible solo al hacer hover. */
export function CeldaEditable({
  valor: valorInicial,
  placeholder,
  onGuardar,
}: {
  valor: string;
  placeholder?: string;
  onGuardar: (nuevo: string) => void;
}) {
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState(valorInicial);

  if (editando) {
    return (
      <input
        className="w-full rounded border border-primary bg-surface px-1.5 py-0.5 text-sm text-fg focus:outline-none"
        value={valor}
        placeholder={placeholder}
        onChange={(ev) => setValor(ev.target.value)}
        onBlur={() => {
          setEditando(false);
          const nuevo = valor.trim();
          if (nuevo !== valorInicial) onGuardar(nuevo);
        }}
        onKeyDown={(ev) => {
          if (ev.key === 'Enter') ev.currentTarget.blur();
          if (ev.key === 'Escape') {
            setValor(valorInicial);
            setEditando(false);
          }
        }}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditando(true)}
      className="group flex items-center gap-1.5 text-left"
      title="Click para editar"
    >
      <span>{valorInicial || <span className="italic text-fg-subtle">{placeholder ?? '—'}</span>}</span>
      <Pencil className="h-3 w-3 shrink-0 text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
    </button>
  );
}
