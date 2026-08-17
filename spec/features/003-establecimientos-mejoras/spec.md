---
name: Establecimientos — Mejoras de trazabilidad y exportación
feature: 003
status: PENDIENTE
---

# Spec — Establecimientos: Nombre del alta, Exportación y Historial de cambios

## Descripción

Tres mejoras sobre el módulo de Establecimientos Informales para cubrir la
necesidad operativa de CANACO: saber quién hizo qué y cuándo, y poder reportar
los datos en Excel y PDF sin trabajo manual.

---

## F1 — Nombre del responsable del alta

### Problema
La tabla de establecimientos ya muestra el email de quien registró el
establecimiento (`registrado_por_email`), pero el email no siempre es
legible. Se necesita el nombre de la persona.

### Solución
Firebase devuelve el `name` del usuario en el ID token (campo estándar).
El backend ya extrae `uid` y `email`; se agrega `name` en el mismo bloque.

### Cambios

**Backend — `backend/routers/candidatos.py`**
- En `crear_candidato_campo`: extraer `decoded.get("name")` y guardarlo como
  `registrado_por_nombre` en el documento Firestore.
- Nuevo endpoint `PATCH /api/candidatos/campo/{doc_id}/nombre`:
  recibe `{ "nombre": "..." }` y actualiza solo `registrado_por_nombre` en Firestore.
  Solo admin puede llamarlo (valida con `require_admin`).

**Frontend — `frontend/src/features/establecimientos-informales/`**
- `model/establecimiento.ts`: agregar `registrado_por_nombre: z.string().nullish()`
- `components/EstablecimientosList.tsx`:
  - Nueva columna "Registrado por" que muestra `registrado_por_nombre ?? registrado_por_email ?? '—'`
  - Si `role === 'admin'`: el nombre es editable inline (click → input → blur guarda).
    Fallback al email para registros anteriores que no tienen nombre.

### Esquema Firestore (candidatos — fuente=campo)
```
registrado_por_uid:     "abc123"
registrado_por_email:   "juan@canaco.mx"
registrado_por_nombre:  "Juan Pérez"   ← NUEVO (auto al crear, editable por admin)
```

---

## F2 — Exportación Excel y PDF

### Problema
Los datos de establecimientos solo son visibles en pantalla. El equipo necesita
reportes para presentar en reuniones y archivar.

### Solución
- **Excel**: endpoint backend que genera `.xlsx` con `openpyxl` (ya instalado).
  Mismo patrón que `/api/canasta/{year}/export/excel`.
- **PDF**: impresión desde el navegador (`window.print()`) con CSS
  `@media print`. Cero dependencias nuevas; el servidor no genera nada.

### Cambios

**Backend — `backend/routers/candidatos.py`**
- Nuevo endpoint `GET /api/candidatos/campo/export/excel`:
  - Lee todos los docs `fuente=campo` de Firestore.
  - Genera `.xlsx` con columnas:
    Nombre · Estado · Giro · Dirección · Notas · Registrado por · Fecha.
  - Devuelve `StreamingResponse` con `Content-Disposition: attachment`.

**Frontend — `frontend/src/features/establecimientos-informales/`**
- `api/useEstablecimientos.ts`: función `descargarExcelEstablecimientos()`
  que llama al endpoint y descarga el blob (igual que `descargarExcelCanasta`).
- `routes/EstablecimientosInformalesPage.tsx`: dos botones en el `PageHeader`:
  - "Exportar Excel" → llama `descargarExcelEstablecimientos()`
  - "Imprimir / PDF" → `window.print()`
- `styles/print.css` (o clase Tailwind `print:`) para ocultar nav/botones
  y mostrar solo la tabla al imprimir.

### Sin dependencias nuevas
No se instala `jspdf` ni `xlsx` en el frontend. openpyxl ya existe en el backend.

---

## F3 — Historial de cambios de status (desde el mapa)

### Problema
Cuando un usuario cambia el tipo/status de un candidato en el mapa
(PanelLateral → selector de tipo), no queda registro de quién lo hizo ni cuándo.
Se necesita un bitácora para control interno.

### Qué se registra
Solo los cambios hechos desde la vista de mapa (`PATCH /api/candidatos/{place_id}/tipo`).
NO se registran cambios del listado de establecimientos (esos ya tienen fecha en el doc).

### Diseño de datos — colección Firestore `historial_cambios`

```
historial_cambios/
  {auto_id}/
    place_id:        "ChIJ..."      # id del candidato cambiado
    nombre:          "Tienda XYZ"   # nombre en el momento del cambio
    tipo_anterior:   "informal"     # valor ANTES del cambio (null si era null)
    tipo_nuevo:      "en_proceso"   # valor DESPUÉS del cambio
    fecha:           "2026-08-05 14:32:10"
    cambiado_por_uid:   "abc123"
    cambiado_por_email: "juan@canaco.mx"
    cambiado_por_nombre: "Juan Pérez"
```

### Cambios

**Backend — `backend/routers/candidatos.py`**
- En `guardar_tipo` (PATCH `/api/candidatos/{place_id}/tipo`):
  1. Leer el tipo actual del doc antes de actualizar.
  2. Extraer uid/email/nombre del token (igual que F1).
  3. Si el tipo cambió (tipo_anterior ≠ tipo_nuevo), escribir un doc en
     `historial_cambios`. Si no cambió, no se escribe nada.
- Nuevo endpoint `GET /api/candidatos/historial`:
  - Lee `historial_cambios` ordenado por `fecha` DESC, limit 500.
  - Devuelve lista de docs.

**Frontend — `frontend/src/features/establecimientos-informales/`**
- `api/useEstablecimientos.ts`: nuevo hook `useHistorialCambios()` con
  `queryKey: ['historial-cambios']`, `staleTime: 30_000`.
- `components/HistorialList.tsx`: tabla con columnas:
  Nombre · Cambio (anterior → nuevo) · Fecha · Cambiado por.
  El cambio se muestra como `"Informal → En proceso"` con colores de tono.
- `routes/EstablecimientosInformalesPage.tsx`: tab nuevo "Historial" al
  final de los tabs existentes.

### Por qué en la misma página de Establecimientos
El historial es parte del flujo de visitas de campo: los técnicos cambian
estados en el mapa y el admin los revisa en el listado. Reutiliza los tabs
existentes sin nueva ruta ni ítem de NavTabs.

### Sin polling
El historial no necesita actualizarse en tiempo real. `staleTime: 30_000`
es suficiente; el usuario puede recargar manualmente si quiere lo más reciente.

---

## Resumen de archivos a modificar/crear

| Archivo | Acción |
|---------|--------|
| `backend/routers/candidatos.py` | Modificar `crear_candidato_campo`, `guardar_tipo`; agregar endpoint Excel e historial |
| `frontend/.../model/establecimiento.ts` | Agregar `registrado_por_nombre` |
| `frontend/.../components/EstablecimientosList.tsx` | Columna "Registrado por" |
| `frontend/.../components/HistorialList.tsx` | NUEVO — tabla de historial |
| `frontend/.../api/useEstablecimientos.ts` | `descargarExcelEstablecimientos`, `useHistorialCambios` |
| `frontend/.../routes/EstablecimientosInformalesPage.tsx` | Botones Excel/PDF, tab Historial |

**Total: 1 archivo nuevo, 5 modificaciones. Sin nuevas dependencias.**
