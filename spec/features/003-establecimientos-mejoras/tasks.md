---
name: Tasks — Establecimientos Mejoras (F003)
feature: 003
status: PENDIENTE
---

# Tasks — Establecimientos: Nombre, Exportación e Historial

## F1 — Nombre del responsable del alta

### Backend
- [ ] `candidatos.py` · `crear_candidato_campo`: extraer `decoded.get("name", "")` y guardar como `registrado_por_nombre`
- [ ] `candidatos.py`: endpoint `PATCH /api/candidatos/campo/{doc_id}/nombre` — actualiza `registrado_por_nombre` (solo admin)

### Frontend
- [ ] `model/establecimiento.ts`: agregar campo `registrado_por_nombre: z.string().nullish()`
- [ ] `api/useEstablecimientos.ts`: mutación `useActualizarNombreResponsable()` → `PATCH /candidatos/campo/{id}/nombre`
- [ ] `components/EstablecimientosList.tsx`: columna "Registrado por" con fallback `nombre ?? email ?? '—'`; edición inline si `role === 'admin'`

---

## F2 — Exportación Excel y PDF

### Backend
- [ ] `candidatos.py`: endpoint `GET /api/candidatos/campo/export/excel`
  - Leer docs `fuente=campo` de Firestore
  - Generar `.xlsx` con openpyxl (columnas: Nombre, Estado, Giro, Dirección, Notas, Registrado por, Fecha)
  - Retornar `StreamingResponse` con `Content-Disposition: attachment; filename=establecimientos.xlsx`

### Frontend
- [ ] `api/useEstablecimientos.ts`: función `descargarExcelEstablecimientos()` (descarga blob del endpoint)
- [ ] `routes/EstablecimientosInformalesPage.tsx`: botón "Exportar Excel" en PageHeader
- [ ] `routes/EstablecimientosInformalesPage.tsx`: botón "Imprimir / PDF" → `window.print()`
- [ ] CSS `@media print`: ocultar header/nav/botones, mostrar solo la tabla activa

---

## F3 — Historial de cambios de status

### Backend
- [ ] `candidatos.py` · `guardar_tipo`:
  - Leer tipo actual del doc antes del update
  - Extraer uid/email/nombre del token
  - Si tipo cambió: escribir doc en colección `historial_cambios`
- [ ] `candidatos.py`: endpoint `GET /api/candidatos/historial` (limit 500, orden DESC por fecha)

### Frontend
- [ ] `api/useEstablecimientos.ts`: hook `useHistorialCambios()` → `GET /api/candidatos/historial`
- [ ] `components/HistorialList.tsx`: tabla (Nombre · Cambio · Fecha · Cambiado por)
- [ ] `routes/EstablecimientosInformalesPage.tsx`: tab "Historial" con `<HistorialList />`
