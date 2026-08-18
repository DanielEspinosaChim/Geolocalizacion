import { Trash2 } from 'lucide-react';
import type { Role } from '@core/auth';
import { Button, Td, Tr, useConfirm } from '@shared/ui';
import {
  useActualizarInfoCampo,
  useActualizarNombreResponsable,
  useActualizarStatusCampo,
  useEliminarEstablecimiento,
} from '../api/useEstablecimientos';
import {
  GIROS_COMUNES,
  STATUS_ESTABLECIMIENTO,
  STATUS_META,
  type Establecimiento,
  type StatusEstablecimiento,
} from '../model/establecimiento';
import { CeldaEditable, CeldaSelect } from './CeldasEditables';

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

function CeldaDireccion({ establecimiento: e }: { establecimiento: Establecimiento }) {
  if (e.direccion) {
    return (
      <span title={e.direccion} className="block max-w-xs truncate">
        {e.direccion}
      </span>
    );
  }
  if (e.lat != null && e.lng != null) {
    return (
      <span className="text-xs text-fg-subtle">
        {e.lat.toFixed(5)}, {e.lng.toFixed(5)}
      </span>
    );
  }
  return <span className="text-fg-subtle">—</span>;
}

function CeldaFoto({ establecimiento: e }: { establecimiento: Establecimiento }) {
  if (!e.foto_url) return <span className="text-fg-subtle">—</span>;
  return (
    <a href={e.foto_url} target="_blank" rel="noreferrer">
      <img
        src={e.foto_url}
        alt={e.nombre}
        className="h-12 w-12 rounded-md object-cover border border-border"
      />
    </a>
  );
}

function BotonEliminar({ establecimiento: e }: { establecimiento: Establecimiento }) {
  const eliminar = useEliminarEstablecimiento();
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
    <Button
      variant="ghost"
      size="sm"
      aria-label="Eliminar"
      loading={eliminar.isPending}
      onClick={() => void handleEliminar()}
    >
      <Trash2 className="h-4 w-4 text-danger" aria-hidden="true" />
    </Button>
  );
}

export function FilaEstablecimiento({
  establecimiento: e,
  role,
}: {
  establecimiento: Establecimiento;
  role: Role;
}) {
  const actualizarStatus = useActualizarStatusCampo();
  const actualizarInfo = useActualizarInfoCampo();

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

      <Td>
        <CeldaDireccion establecimiento={e} />
      </Td>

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

      <Td>
        <CeldaFoto establecimiento={e} />
      </Td>

      {/* Eliminar (solo admin) */}
      {role === 'admin' && (
        <Td>
          <BotonEliminar establecimiento={e} />
        </Td>
      )}
    </Tr>
  );
}
