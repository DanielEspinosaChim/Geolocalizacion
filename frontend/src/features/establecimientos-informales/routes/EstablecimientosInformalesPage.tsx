import { PlusCircle } from 'lucide-react';
import { useState } from 'react';
import {
  Button,
  Page,
  PageHeader,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@shared/ui';
import { useSession } from '@features/auth';
import {
  descargarExcelEstablecimientos,
  descargarExcelHistorial,
  descargarPdfEstablecimientos,
  descargarPdfHistorial,
  useEstablecimientos,
} from '../api/useEstablecimientos';
import { EstablecimientosList } from '../components/EstablecimientosList';
import { HistorialList } from '../components/HistorialList';
import { RegistroEstablecimientoModal } from '../components/RegistroEstablecimientoModal';
import {
  STATUS_ESTABLECIMIENTO,
  STATUS_META,
  type StatusEstablecimiento,
} from '../model/establecimiento';

function BadgeConteo({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="ml-1.5 rounded-full bg-surface-raised px-1.5 py-px text-2xs font-bold tabular-nums text-fg-muted">
      {n}
    </span>
  );
}

function AccionesHeader({
  enHistorial,
  onRegistrar,
}: {
  enHistorial: boolean;
  onRegistrar: () => void;
}) {
  if (enHistorial) {
    return (
      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => void descargarExcelHistorial()}>
          Exportar Excel
        </Button>
        <Button variant="secondary" onClick={() => void descargarPdfHistorial()}>
          Exportar PDF
        </Button>
      </div>
    );
  }
  return (
    <div className="flex gap-2">
      <Button variant="secondary" onClick={() => void descargarExcelEstablecimientos()}>
        Exportar Excel
      </Button>
      <Button variant="secondary" onClick={() => void descargarPdfEstablecimientos()}>
        Exportar PDF
      </Button>
      <Button onClick={onRegistrar}>
        <PlusCircle className="h-4 w-4" aria-hidden="true" />
        Registrar establecimiento
      </Button>
    </div>
  );
}

export function EstablecimientosInformalesPage() {
  const { user } = useSession();
  const [modalAbierto, setModalAbierto] = useState(false);
  const [tabActivo, setTabActivo] = useState('todos');
  const role = user?.role ?? 'tecnico';

  const { data: todos = [] } = useEstablecimientos();

  function conteo(s: StatusEstablecimiento) {
    return todos.filter((e) => e.status === s).length;
  }

  const enHistorial = tabActivo === 'historial';

  return (
    <Page width="wide">
      <PageHeader
        eyebrow="Visitas de campo"
        title="Establecimientos"
        description={
          enHistorial
            ? 'Registro de cambios de estado realizados desde el mapa.'
            : 'Registro de establecimientos identificados durante visitas de campo.'
        }
        actions={
          <AccionesHeader enHistorial={enHistorial} onRegistrar={() => setModalAbierto(true)} />
        }
      />

      <Tabs value={tabActivo} onValueChange={setTabActivo}>
        <TabsList>
          <TabsTrigger value="todos">
            Todos
            <BadgeConteo n={todos.length} />
          </TabsTrigger>
          {STATUS_ESTABLECIMIENTO.map((s) => (
            <TabsTrigger key={s} value={s}>
              {STATUS_META[s].label}
              <BadgeConteo n={conteo(s)} />
            </TabsTrigger>
          ))}
          <TabsTrigger value="historial">Historial</TabsTrigger>
        </TabsList>

        <TabsContent value="todos">
          <EstablecimientosList role={role} statusFiltro={null} />
        </TabsContent>

        {STATUS_ESTABLECIMIENTO.map((s) => (
          <TabsContent key={s} value={s}>
            <EstablecimientosList role={role} statusFiltro={s} />
          </TabsContent>
        ))}

        <TabsContent value="historial">
          <HistorialList />
        </TabsContent>
      </Tabs>

      <RegistroEstablecimientoModal
        open={modalAbierto}
        onClose={() => setModalAbierto(false)}
      />
    </Page>
  );
}
