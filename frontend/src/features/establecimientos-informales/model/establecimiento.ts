import { z } from 'zod';

export const STATUS_ESTABLECIMIENTO = ['informal', 'en_proceso', 'formal', 'cerrado'] as const;
export type StatusEstablecimiento = (typeof STATUS_ESTABLECIMIENTO)[number];

export const STATUS_META: Record<
  StatusEstablecimiento,
  { label: string; tone: 'warning' | 'info' | 'success' | 'danger'; descripcion: string }
> = {
  informal: {
    label: 'Informal',
    tone: 'warning',
    descripcion: 'Opera sin registro formal',
  },
  en_proceso: {
    label: 'En proceso',
    tone: 'info',
    descripcion: 'En proceso de formalización',
  },
  formal: {
    label: 'Formal',
    tone: 'success',
    descripcion: 'Registrado y operando formalmente',
  },
  cerrado: {
    label: 'Cerrado / No existe',
    tone: 'danger',
    descripcion: 'Ya no opera o no existe en la dirección',
  },
};

export const establecimientoSchema = z.object({
  id: z.string(),
  nombre: z.string(),
  status: z.enum(STATUS_ESTABLECIMIENTO).catch('informal'),
  lat: z.number().nullish(),
  lng: z.number().nullish(),
  direccion: z.string().nullish(),
  giro: z.string().nullish(),
  notas: z.string().nullish(),
  foto_url: z.string().nullish(),
  registrado_por_uid: z.string().nullish(),
  registrado_por_email: z.string().nullish(),
  registrado_por_nombre: z.string().nullish(),
  fecha: z.string().nullish(),
});

export const establecimientoListSchema = z.array(establecimientoSchema);
export type Establecimiento = z.infer<typeof establecimientoSchema>;

export const GIROS_COMUNES = [
  'Abarrotes',
  'Alimentos y bebidas',
  'Artesanías',
  'Bazar / mercado de pulgas',
  'Carnicería',
  'Dulces y snacks',
  'Electrónica / accesorios',
  'Ferretería',
  'Flores y plantas',
  'Joyería / bisutería',
  'Papelería',
  'Ropa y calzado',
  'Servicios (estética, reparaciones…)',
  'Tacos / antojitos',
  'Tortillería',
  'Otro',
] as const;
