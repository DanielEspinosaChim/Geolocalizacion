import { ClipboardList } from 'lucide-react';
import { EmptyState, QueryBoundary, Table, TBody, Td, Th, THead, Tr } from '@shared/ui';
import { useHistorialCambios } from '../api/useEstablecimientos';

const TIPO_LABELS: Record<string, string> = {
  informal: 'Informal',
  en_proceso: 'En proceso',
  formal: 'Formal',
  cerrado: 'Cerrado',
};

const TIPO_COLORS: Record<string, string> = {
  informal: 'text-danger',
  en_proceso: 'text-warning',
  formal: 'text-success',
  cerrado: 'text-fg-muted',
};

function TipoChip({ tipo }: { tipo: string | null }) {
  if (!tipo) return <span className="text-fg-subtle italic">Sin tipo</span>;
  return (
    <span className={`font-semibold ${TIPO_COLORS[tipo] ?? 'text-fg'}`}>
      {TIPO_LABELS[tipo] ?? tipo}
    </span>
  );
}

export function HistorialList() {
  const query = useHistorialCambios();
  return (
    <QueryBoundary query={query}>
      {(historial) => {
        if (historial.length === 0) {
          return (
            <EmptyState
              icon={<ClipboardList className="h-8 w-8 text-fg-subtle" />}
              title="Sin cambios registrados"
              hint="Los cambios de estado hechos desde el mapa aparecerán aquí."
            />
          );
        }
        return (
            <Table>
            <THead>
              <Tr>
                <Th>Negocio</Th>
                <Th>Cambio</Th>
                <Th>Fecha</Th>
                <Th>Realizado por</Th>
              </Tr>
            </THead>
            <TBody>
              {historial.map((h) => (
                <Tr key={h.id}>
                  <Td className="font-medium">{h.nombre || <span className="text-fg-subtle">—</span>}</Td>
                  <Td>
                    <span className="flex items-center gap-1.5 text-sm">
                      <TipoChip tipo={h.tipo_anterior} />
                      <span className="text-fg-subtle">→</span>
                      <TipoChip tipo={h.tipo_nuevo} />
                    </span>
                  </Td>
                  <Td>
                    <span className="whitespace-nowrap text-xs text-fg-subtle">{h.fecha ?? '—'}</span>
                  </Td>
                  <Td>
                    <div className="grid gap-0.5">
                      <span className="text-sm">
                        {h.cambiado_por_nombre || <span className="text-fg-subtle">—</span>}
                      </span>
                      {h.cambiado_por_email && (
                        <span className="text-xs text-fg-subtle">{h.cambiado_por_email}</span>
                      )}
                    </div>
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        );
      }}
    </QueryBoundary>
  );
}
