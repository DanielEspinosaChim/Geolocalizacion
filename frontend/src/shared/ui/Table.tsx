import type { HTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from 'react';

interface TableProps extends HTMLAttributes<HTMLTableElement> {
  /** Borde y radio propios. Se apagan cuando la tabla ya vive dentro de una tarjeta. */
  framed?: boolean;
  /**
   * Clases extra para el contenedor (p. ej. `max-h-[70vh] overflow-y-auto`).
   * Va en el MISMO div que ya trae `overflow-x-auto`: si el scroll vertical
   * se pone en un div propio por fuera, ese div —no este— pasa a ser el
   * ancestro con overflow más cercano y el `sticky` de `THead` se rompe.
   */
  wrapperClassName?: string;
}

/** Tabla semántica; el contenedor hace el scroll (horizontal y, si se pide, vertical). */
export function Table({ className = '', framed = true, wrapperClassName = '', children, ...rest }: TableProps) {
  return (
    <div
      className={`overflow-x-auto ${framed ? 'rounded-card border border-border' : ''} ${wrapperClassName}`}
    >
      <table {...rest} className={`w-full border-collapse text-sm ${className}`}>
        {children}
      </table>
    </div>
  );
}

/** `sticky top-0`: si el ancestro hace scroll vertical, el encabezado queda fijo. */
export function THead(props: HTMLAttributes<HTMLTableSectionElement>) {
  return <thead {...props} className={`sticky top-0 z-10 bg-surface-raised ${props.className ?? ''}`} />;
}

export function TBody(props: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody {...props} />;
}

export function Tr({ className = '', ...rest }: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      {...rest}
      className={`border-b border-border transition-colors last:border-b-0 hover:bg-surface-raised/50 ${className}`}
    />
  );
}

export function Th({ className = '', ...rest }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      {...rest}
      className={`px-3.5 py-2.5 text-left text-xs2 font-bold uppercase tracking-wider text-fg-subtle ${className}`}
    />
  );
}

export function Td({ className = '', ...rest }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td {...rest} className={`px-3.5 py-2.5 align-top ${className}`} />;
}
