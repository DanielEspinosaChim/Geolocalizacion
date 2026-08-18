import { MapPin } from 'lucide-react';
import type { Role } from '@core/auth';
import { EmptyState, QueryBoundary, Table, TBody, Th, THead, Tr } from '@shared/ui';
import { useEstablecimientos } from '../api/useEstablecimientos';
import type { StatusEstablecimiento } from '../model/establecimiento';
import { FilaEstablecimiento } from './FilaEstablecimiento';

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
