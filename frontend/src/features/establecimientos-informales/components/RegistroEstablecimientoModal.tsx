import { LocateFixed, Store } from 'lucide-react';
import { useState } from 'react';
import { obtenerGPS } from '@shared/lib/geo';
import { reverseGeocode } from '@shared/api';
import {
  Button,
  Combobox,
  FotoField,
  Modal,
  ModalFooter,
  TextField,
  TextareaField,
  toast,
} from '@shared/ui';
import { useRegistrarEstablecimiento } from '../api/useEstablecimientos';
import {
  GIROS_COMUNES,
  STATUS_ESTABLECIMIENTO,
  STATUS_META,
  type StatusEstablecimiento,
} from '../model/establecimiento';

interface Props {
  open: boolean;
  onClose: () => void;
}

interface Ubicacion {
  lat: number;
  lng: number;
  direccion: string;
}

const TONE_CLASES: Record<string, { activo: string; inactivo: string }> = {
  warning: {
    activo: 'border-warning bg-warning/10 text-warning',
    inactivo: 'border-border text-fg-muted hover:border-warning/50 hover:text-warning',
  },
  info: {
    activo: 'border-info bg-info/10 text-info',
    inactivo: 'border-border text-fg-muted hover:border-info/50 hover:text-info',
  },
  success: {
    activo: 'border-success bg-success/10 text-success',
    inactivo: 'border-border text-fg-muted hover:border-success/50 hover:text-success',
  },
  danger: {
    activo: 'border-danger bg-danger/10 text-danger',
    inactivo: 'border-border text-fg-muted hover:border-danger/50 hover:text-danger',
  },
};

export function RegistroEstablecimientoModal({ open, onClose }: Props) {
  const [nombre, setNombre] = useState('');
  const [nombreAsesor, setNombreAsesor] = useState('');
  const [status, setStatus] = useState<StatusEstablecimiento>('informal');
  const [giro, setGiro] = useState('');
  const [notas, setNotas] = useState('');
  const [foto, setFoto] = useState<File | null>(null);
  const [fotoKey, setFotoKey] = useState(0);
  const [ubicacion, setUbicacion] = useState<Ubicacion | null>(null);
  const [buscandoGPS, setBuscandoGPS] = useState(false);

  const registrar = useRegistrarEstablecimiento();

  async function capturarGPS() {
    setBuscandoGPS(true);
    try {
      const pos = await obtenerGPS();
      const dir = await reverseGeocode(pos.lat, pos.lng);
      setUbicacion({ lat: pos.lat, lng: pos.lng, direccion: dir });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo obtener tu ubicación');
    } finally {
      setBuscandoGPS(false);
    }
  }

  function resetForm() {
    setNombre('');
    setNombreAsesor('');
    setStatus('informal');
    setGiro('');
    setNotas('');
    setFoto(null);
    setFotoKey((k) => k + 1);
    setUbicacion(null);
  }

  function handleClose() {
    resetForm();
    onClose();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nombre.trim()) {
      toast.error('Escribe el nombre del establecimiento');
      return;
    }
    if (!ubicacion) {
      toast.error('Captura la ubicación antes de guardar');
      return;
    }
    registrar.mutate(
      {
        nombre: nombre.trim(),
        status,
        lat: ubicacion.lat,
        lng: ubicacion.lng,
        direccion: ubicacion.direccion,
        giro,
        notas,
        foto,
        nombre_asesor: nombreAsesor.trim(),
      },
      {
        onSuccess: () => {
          resetForm();
          onClose();
        },
      },
    );
  }

  return (
    <Modal open={open} onClose={handleClose} title="Registrar establecimiento">
      <form id="form-establecimiento" onSubmit={handleSubmit} className="grid gap-4 p-4">
        {/* Nombre */}
        <TextField
          label="Nombre del establecimiento"
          required
          autoFocus
          placeholder="Ej. Tienda de doña María"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
        />

        {/* Asesor responsable */}
        <TextField
          label="Nombre del asesor responsable"
          placeholder="Ej. Juan Pérez"
          value={nombreAsesor}
          onChange={(e) => setNombreAsesor(e.target.value)}
        />

        {/* Status */}
        <div className="grid gap-2">
          <span className="text-xs2 font-bold uppercase tracking-wider text-fg-subtle">
            Estado del establecimiento
          </span>
          <div className="grid grid-cols-2 gap-2">
            {STATUS_ESTABLECIMIENTO.map((s) => {
              const meta = STATUS_META[s];
              const clases = TONE_CLASES[meta.tone];
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={status === s}
                  onClick={() => setStatus(s)}
                  className={`rounded-control border px-3 py-2 text-left transition-colors ${
                    status === s ? clases.activo : clases.inactivo
                  }`}
                >
                  <p className="text-sm font-semibold">{meta.label}</p>
                  <p className="text-xs opacity-70">{meta.descripcion}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Giro */}
        <Combobox
          label="Giro o tipo (opcional)"
          clearable
          options={GIROS_COMUNES.map((g) => ({ value: g, label: g }))}
          value={giro || null}
          onChange={(v) => setGiro(v ?? '')}
        />

        {/* Ubicación GPS */}
        <div className="grid gap-2">
          <span className="text-xs2 font-bold uppercase tracking-wider text-fg-subtle">
            Ubicación
          </span>
          <Button
            type="button"
            variant={ubicacion ? 'secondary' : 'primary'}
            loading={buscandoGPS}
            onClick={() => void capturarGPS()}
          >
            {!buscandoGPS && <LocateFixed className="h-4 w-4" aria-hidden="true" />}
            {buscandoGPS
              ? 'Obteniendo ubicación…'
              : ubicacion
                ? 'Actualizar ubicación'
                : 'Capturar mi ubicación'}
          </Button>
          {ubicacion && (
            <TextField
              label="Dirección detectada"
              readOnly
              value={ubicacion.direccion}
              className="border-success/40"
            />
          )}
          {ubicacion && (
            <p className="text-xs text-fg-subtle">
              Lat {ubicacion.lat.toFixed(6)}, Lng {ubicacion.lng.toFixed(6)}
            </p>
          )}
        </div>

        {/* Notas */}
        <TextareaField
          label="Notas (opcional)"
          placeholder="Descripción, horario, observaciones, motivo de cierre…"
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
        />

        {/* Foto */}
        <div className="grid gap-1.5">
          <span className="text-xs2 font-bold uppercase tracking-wider text-fg-subtle">
            Foto del establecimiento (opcional)
          </span>
          <FotoField key={fotoKey} onChange={(f) => setFoto(f)} />
        </div>
      </form>

      <ModalFooter>
        <Button variant="ghost" onClick={handleClose} disabled={registrar.isPending}>
          Cancelar
        </Button>
        <Button
          type="submit"
          form="form-establecimiento"
          loading={registrar.isPending}
          disabled={!nombre.trim() || !ubicacion}
        >
          {!registrar.isPending && <Store className="h-4 w-4" aria-hidden="true" />}
          Guardar
        </Button>
      </ModalFooter>
    </Modal>
  );
}
