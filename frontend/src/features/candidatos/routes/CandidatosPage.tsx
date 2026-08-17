import { useMemo, useState } from 'react';
import { formatNumero } from '@shared/lib/format';
import { BottomSheet } from '@shared/ui';
import { buscarColoniaMatch, useCapas, useColonias } from '@features/colonias-zonas';
import { useCandidatos } from '../api/useCandidatos';
import { useCargaProgresiva } from '../api/useCargaProgresiva';
import { MapaCandidatos } from '../components/MapaCandidatos';
import { PanelLateral, PanelLateralContenido } from '../components/PanelLateral';
import type { Candidato } from '../model/candidato';
import { filtrarCandidatos, SIN_FILTROS, type Filtros } from '../model/filtros';

export function CandidatosPage() {
  const { data: candidatos = [], isPending } = useCandidatos();
  const { data: colonias = [] } = useColonias();
  const estado = useCargaProgresiva();
  const [filtros, setFiltros] = useState<Filtros>(SIN_FILTROS);
  const capas = useCapas();
  const [seleccionadoId, setSeleccionadoId] = useState<string | null>(null);
  // Siempre leer el candidato del cache para que el badge y tipo se actualicen
  // después de guardar, sin necesidad de cerrar el popup.
  const seleccionado = useMemo(
    () => candidatos.find((c) => c.place_id === seleccionadoId) ?? null,
    [candidatos, seleccionadoId],
  );
  // Mientras se busca, el cajón inferior se oculta para no competir con el
  // panel de sugerencias del buscador.
  const [buscando, setBuscando] = useState(false);

  const filtrados = useMemo(() => filtrarCandidatos(candidatos, filtros), [candidatos, filtros]);

  /** Click en un polígono de colonia → filtra candidatos (match fuzzy del legacy). */
  function onColoniaPoligono(nombreUpper: string) {
    const match = buscarColoniaMatch(nombreUpper, colonias);
    setFiltros((f) => ({ ...f, colonia: match?.id ?? nombreUpper }));
  }

  const onSelect = (c: Candidato | null) => setSeleccionadoId(c?.place_id ?? null);

  const panelProps = {
    filtros,
    onFiltros: setFiltros,
    filtrados,
    isPending,
    seleccionadoId: seleccionadoId,
    onSelect,
  };

  return (
    /* `relative`: en desktop el panel sale del flujo y flota sobre el mapa; en
       móvil el mapa ocupa todo y las herramientas van en el cajón inferior
       (patrón Google Maps), en vez del viejo toggle mapa/lista. */
    <div className="relative flex h-full min-h-0">
      <PanelLateral {...panelProps} />
      <MapaCandidatos
        visible
        filtrados={filtrados}
        totalCargados={candidatos.length}
        estado={estado}
        capas={capas}
        coloniaSeleccionada={filtros.colonia}
        onColoniaPoligono={onColoniaPoligono}
        seleccionado={seleccionado}
        onSelect={onSelect}
        busqueda={filtros.q}
        onBusqueda={(q) => setFiltros((f) => ({ ...f, q }))}
        buscando={buscando}
        onBuscando={setBuscando}
      />
      {buscando ? null : (
        <BottomSheet
          className="md:hidden"
          title={
            <>
              Negocios
              <span className="text-xs font-semibold tabular-nums text-fg-muted">
                {isPending ? '…' : formatNumero(filtrados.length)}
              </span>
            </>
          }
        >
          <PanelLateralContenido {...panelProps} />
        </BottomSheet>
      )}
    </div>
  );
}
