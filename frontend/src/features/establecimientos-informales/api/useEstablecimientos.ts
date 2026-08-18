import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { http } from '@core/api';
import { apiClient } from '@shared/api';
import { toast } from '@shared/ui';
import { candidatosKeys } from '@features/candidatos';
import {
  establecimientoListSchema,
  type Establecimiento,
  type StatusEstablecimiento,
} from '../model/establecimiento';

export const establecimientosKeys = {
  all: ['candidatos-campo'] as const,
  list: () => ['candidatos-campo', 'list'] as const,
  conteos: () => ['candidatos-campo', 'conteos'] as const,
};

export function useEstablecimientos() {
  return useQuery({
    queryKey: establecimientosKeys.list(),
    queryFn: async ({ signal }) => {
      const data = await apiClient.get<unknown>('/candidatos/campo', { signal });
      return establecimientoListSchema.parse(data);
    },
    staleTime: 30_000,
  });
}

export interface ConteosCampo {
  informal: number;
  en_proceso: number;
  formal: number;
  cerrado: number;
}

export function useConteosCampo() {
  return useQuery({
    queryKey: establecimientosKeys.conteos(),
    queryFn: async ({ signal }) =>
      apiClient.get<ConteosCampo>('/candidatos/campo/conteos', { signal }),
    staleTime: 60_000,
  });
}

export interface NuevoEstablecimiento {
  nombre: string;
  status: StatusEstablecimiento;
  lat: number;
  lng: number;
  direccion: string;
  giro: string;
  notas: string;
  foto: File | null;
  nombre_asesor: string;
}

export function useRegistrarEstablecimiento() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (e: NuevoEstablecimiento) => {
      const fd = new FormData();
      fd.append('nombre', e.nombre);
      fd.append('status', e.status);
      fd.append('lat', String(e.lat));
      fd.append('lng', String(e.lng));
      fd.append('direccion', e.direccion);
      fd.append('giro', e.giro);
      fd.append('notas', e.notas);
      fd.append('nombre_asesor', e.nombre_asesor);
      if (e.foto) fd.append('foto', e.foto);
      return apiClient.postForm<Establecimiento>('/candidatos/campo', fd);
    },
    onSuccess: () => {
      toast.success('Establecimiento registrado');
      void queryClient.invalidateQueries({ queryKey: establecimientosKeys.all });
      void queryClient.invalidateQueries({ queryKey: candidatosKeys.all });
    },
    meta: { errorMessage: 'Error al registrar el establecimiento' },
  });
}

export function useActualizarStatusCampo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: StatusEstablecimiento }) =>
      apiClient.patch(`/candidatos/campo/${encodeURIComponent(id)}/status`, { status }),
    onSuccess: () => {
      toast.success('Estado actualizado');
      void queryClient.invalidateQueries({ queryKey: establecimientosKeys.all });
    },
    meta: { errorMessage: 'Error al actualizar el estado' },
  });
}

export interface HistorialCambio {
  id: string;
  place_id: string;
  nombre: string;
  tipo_anterior: string | null;
  tipo_nuevo: string;
  fecha: string;
  cambiado_por_email?: string;
  cambiado_por_nombre?: string;
}

export function useHistorialCambios() {
  return useQuery({
    queryKey: ['historial-cambios'] as const,
    queryFn: async ({ signal }) =>
      apiClient.get<HistorialCambio[]>('/candidatos/historial', { signal }),
    staleTime: 30_000,
  });
}

export function useActualizarInfoCampo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...campos }: { id: string; nombre?: string; giro?: string }) =>
      apiClient.patch(`/candidatos/campo/${encodeURIComponent(id)}/info`, campos),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: establecimientosKeys.all });
    },
    meta: { errorMessage: 'Error al actualizar' },
  });
}

export function useActualizarNombreResponsable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, nombre }: { id: string; nombre: string }) =>
      apiClient.patch(`/candidatos/campo/${encodeURIComponent(id)}/nombre`, { nombre }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: establecimientosKeys.all });
    },
    meta: { errorMessage: 'Error al actualizar el nombre' },
  });
}

async function descargarBlob(ruta: string, nombre: string): Promise<void> {
  const { data } = await http.get<Blob>(ruta, { responseType: 'blob' });
  const url = URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
}

export function descargarExcelEstablecimientos(): Promise<void> {
  return descargarBlob('/candidatos/campo/export/excel', 'establecimientos.xlsx');
}

export function descargarPdfEstablecimientos(): Promise<void> {
  return descargarBlob('/candidatos/campo/export/pdf', 'establecimientos.pdf');
}

export function descargarExcelHistorial(): Promise<void> {
  return descargarBlob('/candidatos/historial/export/excel', 'historial_cambios.xlsx');
}

export function descargarPdfHistorial(): Promise<void> {
  return descargarBlob('/candidatos/historial/export/pdf', 'historial_cambios.pdf');
}

export function useEliminarEstablecimiento() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/candidatos/campo/${encodeURIComponent(id)}`);
    },
    onSuccess: () => {
      toast.success('Establecimiento eliminado');
      void queryClient.invalidateQueries({ queryKey: establecimientosKeys.all });
      void queryClient.invalidateQueries({ queryKey: candidatosKeys.all });
    },
    meta: { errorMessage: 'Error al eliminar' },
  });
}
