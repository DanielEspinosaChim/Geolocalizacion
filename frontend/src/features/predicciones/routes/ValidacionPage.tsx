import type { ReactNode } from 'react';
import { formatNumero } from '@shared/lib/format';
import {
  Badge,
  DataTable,
  EmptyState,
  Page,
  PageHeader,
  QueryBoundary,
  Spinner,
  type Column,
} from '@shared/ui';
import { giroLabel } from '@features/candidatos';
import type { Validacion } from '../model/validacion';
import { useMuestraValidacion } from '../api/usePredicciones';

type Match = Validacion['matches'][number];
type NoMatch = Validacion['no_matches'][number];

/** Columnas de la tabla de coincidencias con el padrón DENUE. */
const COLUMNAS_MATCH: Column<Match>[] = [
  { key: 'google', header: 'Google', cell: (m) => <span className="font-medium">{m.nombre}</span> },
  { key: 'denue', header: 'DENUE', cell: (m) => m.nombre_denue ?? '—' },
  {
    key: 'score',
    header: 'Score',
    className: 'text-right',
    cell: (m) => <Badge tone={m.fuzzy_score >= 85 ? 'success' : 'warning'}>{m.fuzzy_score}</Badge>,
  },
  {
    key: 'dist',
    header: 'Dist.',
    className: 'text-right tabular-nums',
    cell: (m) => (m.distancia_m < 9999 ? `${m.distancia_m} m` : '—'),
  },
];

/** Columnas de la tabla de candidatos sin coincidencia (informales). */
const COLUMNAS_NOMATCH: Column<NoMatch>[] = [
  { key: 'negocio', header: 'Negocio', cell: (c) => <span className="font-medium">{c.nombre}</span> },
  { key: 'giro', header: 'Giro', cell: (c) => giroLabel(c.tipos) },
  { key: 'lat', header: 'Lat', className: 'text-right tabular-nums', cell: (c) => (c.lat ?? 0).toFixed(5) },
  { key: 'lng', header: 'Lng', className: 'text-right tabular-nums', cell: (c) => (c.lng ?? 0).toFixed(5) },
];

const POR_PAGINA = 8;

export function ValidacionPage() {
  const query = useMuestraValidacion();
  return (
    <QueryBoundary
      query={query}
      loading={
        <div className="flex h-full items-center justify-center">
          <Spinner label="Cargando muestra…" />
        </div>
      }
    >
      {(data) => (
        <Page width="wide" className="grid gap-6">
          <PageHeader
            eyebrow="Control de calidad"
            title="Validación del cruce"
            description="Muestra de negocios de Google Maps contrastados contra el padrón DENUE, para comprobar a mano que el emparejamiento funciona"
          />

          {/* Dos columnas independientes: cada una hace su propio scroll vertical
              (encabezado fijo incluido), así ver "sin coincidencia" no exige
              bajar antes por las 2,000 filas de "coincidencias". */}
          <div className="grid min-w-0 gap-6 lg:grid-cols-2">
            <section className="grid min-w-0 gap-2">
              <h2 className="font-display font-bold">
                Coincidencias con DENUE{' '}
                <span className="text-xs font-normal text-fg-muted">
                  {formatNumero(data.matches.length)} registros
                </span>
              </h2>
              <Table wrapperClassName="scrollbar-slim max-h-[70vh] overflow-y-auto">
                <THead>
                  <Tr>
                    <Th>Google</Th>
                    <Th>DENUE</Th>
                    <Th>Score</Th>
                    <Th>Dist.</Th>
                  </Tr>
                </THead>
                <TBody>
                  {data.matches.map((m, i) => (
                    <Tr key={`${m.nombre}-${i}`}>
                      <Td>{m.nombre}</Td>
                      <Td>{m.nombre_denue ?? '—'}</Td>
                      <Td>
                        <Badge tone={m.fuzzy_score >= 85 ? 'success' : 'warning'}>{m.fuzzy_score}</Badge>
                      </Td>
                      <Td>{m.distancia_m < 9999 ? `${m.distancia_m} m` : '—'}</Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </section>

            <section className="grid min-w-0 gap-2">
              <h2 className="font-display font-bold">
                Sin coincidencia (candidatos informales){' '}
                <span className="text-xs font-normal text-fg-muted">
                  {formatNumero(data.no_matches.length)} registros
                </span>
              </h2>
              <Table wrapperClassName="scrollbar-slim max-h-[70vh] overflow-y-auto">
                <THead>
                  <Tr>
                    <Th>Negocio</Th>
                    <Th>Giro</Th>
                    <Th>Lat</Th>
                    <Th>Lng</Th>
                  </Tr>
                </THead>
                <TBody>
                  {data.no_matches.map((c, i) => (
                    <Tr key={`${c.nombre}-${i}`}>
                      <Td>{c.nombre}</Td>
                      <Td>{giroLabel(c.tipos)}</Td>
                      <Td>{(c.lat ?? 0).toFixed(5)}</Td>
                      <Td>{(c.lng ?? 0).toFixed(5)}</Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </section>
          </div>
        </Page>
      )}
    </QueryBoundary>
  );
}

/** Encabezado (título + conteo) sobre una tabla de la validación. */
function TablaSeccion({
  titulo,
  total,
  children,
}: {
  titulo: string;
  total: number;
  children: ReactNode;
}) {
  return (
    <section className="grid min-w-0 gap-2">
      <h2 className="font-display font-bold">
        {titulo}{' '}
        <span className="text-xs font-normal text-fg-muted">{formatNumero(total)} registros</span>
      </h2>
      {children}
    </section>
  );
}
