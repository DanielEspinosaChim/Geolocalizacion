import { LocateFixed } from 'lucide-react';
import { useState } from 'react';
import { reverseGeocode } from '@shared/api';
import { obtenerGPS } from '@shared/lib/geo';
import { Button, TextField, toast } from '@shared/ui';

export interface Ubicacion {
  lat: number;
  lng: number;
  direccion: string;
}

export function useCapturaUbicacion() {
  const [ubicacion, setUbicacion] = useState<Ubicacion | null>(null);
  const [buscando, setBuscando] = useState(false);

  async function capturar() {
    setBuscando(true);
    try {
      const pos = await obtenerGPS();
      const dir = await reverseGeocode(pos.lat, pos.lng);
      setUbicacion({ lat: pos.lat, lng: pos.lng, direccion: dir });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo obtener tu ubicación');
    } finally {
      setBuscando(false);
    }
  }

  return { ubicacion, buscando, capturar, reset: () => setUbicacion(null) };
}

function UbicacionCapturada({ ubicacion }: { ubicacion: Ubicacion }) {
  return (
    <>
      <TextField
        label="Dirección detectada"
        readOnly
        value={ubicacion.direccion}
        className="border-success/40"
      />
      <p className="text-xs text-fg-subtle">
        Lat {ubicacion.lat.toFixed(6)}, Lng {ubicacion.lng.toFixed(6)}
      </p>
    </>
  );
}

export function UbicacionField({
  ubicacion,
  buscando,
  onCapturar,
}: {
  ubicacion: Ubicacion | null;
  buscando: boolean;
  onCapturar: () => void;
}) {
  return (
    <div className="grid gap-2">
      <span className="text-xs2 font-bold uppercase tracking-wider text-fg-subtle">Ubicación</span>
      <Button
        type="button"
        variant={ubicacion ? 'secondary' : 'primary'}
        loading={buscando}
        onClick={onCapturar}
      >
        {!buscando && <LocateFixed className="h-4 w-4" aria-hidden="true" />}
        {buscando ? 'Obteniendo ubicación…' : ubicacion ? 'Actualizar ubicación' : 'Capturar mi ubicación'}
      </Button>
      {ubicacion && <UbicacionCapturada ubicacion={ubicacion} />}
    </div>
  );
}
