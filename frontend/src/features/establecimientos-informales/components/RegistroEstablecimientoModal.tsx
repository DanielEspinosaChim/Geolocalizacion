import { Store } from 'lucide-react';
import { useState } from 'react';
import { Button, Combobox, FotoField, Modal, ModalFooter, TextField, TextareaField, toast } from '@shared/ui';
import { useRegistrarEstablecimiento } from '../api/useEstablecimientos';
import { GIROS_COMUNES, type StatusEstablecimiento } from '../model/establecimiento';
import { StatusSelector } from './StatusSelector';
import { UbicacionField, useCapturaUbicacion } from './UbicacionField';

interface Props {
  open: boolean;
  onClose: () => void;
}

function useRegistroForm(onClose: () => void) {
  const [nombre, setNombre] = useState('');
  const [nombreAsesor, setNombreAsesor] = useState('');
  const [status, setStatus] = useState<StatusEstablecimiento>('informal');
  const [giro, setGiro] = useState('');
  const [notas, setNotas] = useState('');
  const [foto, setFoto] = useState<File | null>(null);
  const [fotoKey, setFotoKey] = useState(0);
  const { ubicacion, buscando: buscandoGPS, capturar: capturarGPS, reset: resetUbicacion } =
    useCapturaUbicacion();

  const registrar = useRegistrarEstablecimiento();

  function resetForm() {
    setNombre('');
    setNombreAsesor('');
    setStatus('informal');
    setGiro('');
    setNotas('');
    setFoto(null);
    setFotoKey((k) => k + 1);
    resetUbicacion();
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
      { onSuccess: () => { resetForm(); onClose(); } },
    );
  }

  return {
    nombre, setNombre,
    nombreAsesor, setNombreAsesor,
    status, setStatus,
    giro, setGiro,
    notas, setNotas,
    fotoKey, setFoto,
    ubicacion, buscandoGPS, capturarGPS,
    registrar,
    handleClose,
    handleSubmit,
  };
}

export function RegistroEstablecimientoModal({ open, onClose }: Props) {
  const f = useRegistroForm(onClose);

  return (
    <Modal open={open} onClose={f.handleClose} title="Registrar establecimiento">
      <form id="form-establecimiento" onSubmit={f.handleSubmit} className="grid gap-4 p-4">
        <TextField
          label="Nombre del establecimiento"
          required
          placeholder="Ej. Tienda de doña María"
          value={f.nombre}
          onChange={(e) => f.setNombre(e.target.value)}
        />

        <TextField
          label="Nombre del asesor responsable"
          placeholder="Ej. Juan Pérez"
          value={f.nombreAsesor}
          onChange={(e) => f.setNombreAsesor(e.target.value)}
        />

        <StatusSelector status={f.status} onChange={f.setStatus} />

        <Combobox
          label="Giro o tipo (opcional)"
          clearable
          options={GIROS_COMUNES.map((g) => ({ value: g, label: g }))}
          value={f.giro || null}
          onChange={(v) => f.setGiro(v ?? '')}
        />

        <UbicacionField
          ubicacion={f.ubicacion}
          buscando={f.buscandoGPS}
          onCapturar={() => void f.capturarGPS()}
        />

        <TextareaField
          label="Notas (opcional)"
          placeholder="Descripción, horario, observaciones, motivo de cierre…"
          value={f.notas}
          onChange={(e) => f.setNotas(e.target.value)}
        />

        <div className="grid gap-1.5">
          <span className="text-xs2 font-bold uppercase tracking-wider text-fg-subtle">
            Foto del establecimiento (opcional)
          </span>
          <FotoField key={f.fotoKey} onChange={(file) => f.setFoto(file)} />
        </div>
      </form>

      <ModalFooter>
        <Button variant="ghost" onClick={f.handleClose} disabled={f.registrar.isPending}>
          Cancelar
        </Button>
        <Button
          type="submit"
          form="form-establecimiento"
          loading={f.registrar.isPending}
          disabled={!f.nombre.trim() || !f.ubicacion}
        >
          {!f.registrar.isPending && <Store className="h-4 w-4" aria-hidden="true" />}
          Guardar
        </Button>
      </ModalFooter>
    </Modal>
  );
}
