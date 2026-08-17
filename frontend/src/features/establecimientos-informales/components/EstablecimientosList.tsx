import { MapPin, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  Button,
  EmptyState,
  QueryBoundary,
  Table,
  TBody,
  Td,
  Th,
  THead,
  Tr,
  useConfirm,
} from '@shared/ui';
import type { Role } from '@core/auth';
import {
  useActualizarInfoCampo,
  useActualizarNombreResponsable,
  useActualizarStatusCampo,
  useEliminarEstablecimiento,
  useEstablecimientos,
} from '../api/useEstablecimientos';
import {
  GIROS_COMUNES,
  STATUS_ESTABLECIMIENTO,
  STATUS_META,
  type Establecimiento,
  type StatusEstablecimiento,
} from '../model/establecimiento';

interface Props {
  role: Role;
  statusFiltro: StatusEstablecimiento | null;
}

export function EstablecimientosList({ role, statusFiltro }: Props) {
  const query = useEstablecimientos();
  return (
    <QueryBoundary query={query}>
      {(todos) => {
        const lista = statusFiltro ? todos.filter((e) => e.status === statusFiltro) : todos;
        if (lista.length === 0) {
          return (
            <EmptyState
              icon={<MapPin className="h-8 w-8 text-fg-subtle" />}
              title="Sin establecimientos en esta categoría"
              hint="Registra uno con el botón de arriba."
            />
          );
        }
        return (
          <Table>
            <THead>
              <Tr>
                <Th>Nombre</Th>
                <Th>Estado</Th>
                <Th>Giro</Th>
                <Th>Dirección</Th>
                <Th>Nombre responsable</Th>
                <Th>Correo</Th>
                <Th>Fecha</Th>
                <Th>Foto</Th>
                {role === 'admin' && <Th />}
              </Tr>
            </THead>
            <TBody>
              {lista.map((e) => (
                <FilaEstablecimiento key={e.id} establecimiento={e} role={role} />
              ))}
            </TBody>
          </Table>
        );
      }}
    </QueryBoundary>
  );
}

/** Celda de select inline: muestra texto con lápiz en hover, abre select al hacer click. */
function CeldaSelect({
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
        autoFocus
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
function CeldaEditable({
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
        autoFocus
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

/** Celda "Nombre responsable": editable por admin, solo lectura para el resto. */
function CeldaNombreResponsable({
  establecimiento: e,
  role,
}: {
  establecimiento: Establecimiento;
  role: Role;
}) {
  const actualizarNombre = useActualizarNombreResponsable();

  if (role === 'admin') {
    return (
      <CeldaEditable
        valor={e.registrado_por_nombre ?? ''}
        placeholder="—"
        onGuardar={(nuevo) => actualizarNombre.mutate({ id: e.id, nombre: nuevo })}
      />
    );
  }

  return (
    <span className="text-sm">
      {e.registrado_por_nombre || <span className="text-fg-subtle">—</span>}
    </span>
  );
}

function FilaEstablecimiento({
  establecimiento: e,
  role,
}: {
  establecimiento: Establecimiento;
  role: Role;
}) {
  const eliminar = useEliminarEstablecimiento();
  const actualizarStatus = useActualizarStatusCampo();
  const actualizarInfo = useActualizarInfoCampo();
  const confirm = useConfirm();

  async function handleEliminar() {
    const ok = await confirm({
      title: 'Eliminar establecimiento',
      description: `¿Eliminar "${e.nombre}"? Esta acción no se puede deshacer.`,
      confirmLabel: 'Eliminar',
      tone: 'danger',
    });
    if (ok) eliminar.mutate(e.id);
  }

  return (
    <Tr>
      {/* Nombre del negocio — editable */}
      <Td className="font-medium">
        <CeldaEditable
          valor={e.nombre}
          placeholder="Sin nombre"
          onGuardar={(nuevo) => actualizarInfo.mutate({ id: e.id, nombre: nuevo })}
        />
      </Td>

      {/* Estado */}
      <Td>
        <select
          value={e.status}
          disabled={actualizarStatus.isPending}
          onChange={(ev) =>
            actualizarStatus.mutate({ id: e.id, status: ev.target.value as StatusEstablecimiento })
          }
          className="rounded-control border border-border bg-surface px-2 py-1 text-xs font-semibold text-fg focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
        >
          {STATUS_ESTABLECIMIENTO.map((s) => (
            <option key={s} value={s}>
              {STATUS_META[s].label}
            </option>
          ))}
        </select>
      </Td>

      {/* Giro — select inline (texto con lápiz en hover) */}
      <Td>
        <CeldaSelect
          valor={e.giro ?? ''}
          opciones={GIROS_COMUNES}
          onCambiar={(nuevo) => actualizarInfo.mutate({ id: e.id, giro: nuevo })}
        />
      </Td>

      {/* Dirección */}
      <Td>
        {e.direccion ? (
          <span title={e.direccion} className="block max-w-xs truncate">
            {e.direccion}
          </span>
        ) : e.lat != null && e.lng != null ? (
          <span className="text-xs text-fg-subtle">
            {e.lat.toFixed(5)}, {e.lng.toFixed(5)}
          </span>
        ) : (
          <span className="text-fg-subtle">—</span>
        )}
      </Td>

      {/* Nombre responsable */}
      <Td>
        <CeldaNombreResponsable establecimiento={e} role={role} />
      </Td>

      {/* Correo (no editable) */}
      <Td>
        <span className="text-xs text-fg-subtle">
          {e.registrado_por_email || '—'}
        </span>
      </Td>

      {/* Fecha */}
      <Td>
        <span className="whitespace-nowrap text-xs text-fg-subtle">{e.fecha ?? '—'}</span>
      </Td>

      {/* Foto */}
      <Td>
        {e.foto_url ? (
          <a href={e.foto_url} target="_blank" rel="noreferrer">
            <img
              src={e.foto_url}
              alt={e.nombre}
              className="h-12 w-12 rounded-md object-cover border border-border"
            />
          </a>
        ) : (
          <span className="text-fg-subtle">—</span>
        )}
      </Td>

      {/* Eliminar (solo admin) */}
      {role === 'admin' && (
        <Td>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Eliminar"
            loading={eliminar.isPending}
            onClick={() => void handleEliminar()}
          >
            <Trash2 className="h-4 w-4 text-danger" aria-hidden="true" />
          </Button>
        </Td>
      )}
    </Tr>
  );
}
