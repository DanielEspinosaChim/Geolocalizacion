---
name: Plan — Establecimientos Mejoras (F003)
feature: 003
status: PENDIENTE
---

# Plan de implementación — Establecimientos: Nombre, Exportación e Historial

## Orden de construcción recomendado

```
1. [Backend] F1 — Guardar registrado_por_nombre en crear_candidato_campo
2. [Frontend] F1 — Campo en schema + columna en tabla
3. [Backend] F3 — Lógica de historial en guardar_tipo + colección historial_cambios
4. [Backend] F3 — Endpoint GET /api/candidatos/historial
5. [Frontend] F3 — Hook useHistorialCambios + componente HistorialList
6. [Frontend] F3 — Tab "Historial" en EstablecimientosInformalesPage
7. [Backend] F2 — Endpoint GET /api/candidatos/campo/export/excel (openpyxl)
8. [Frontend] F2 — Función descargarExcelEstablecimientos + botones Excel y PDF
9. [Frontend] F2 — CSS @media print
```

**Por qué este orden:**
- F1 es el cambio más pequeño y valida que la extracción del token funciona → base para F3 (que también necesita nombre del usuario).
- F3 va antes de F2 porque el historial reutiliza la lógica de extracción de usuario ya probada en F1. Además es la funcionalidad más crítica para el negocio.
- F2 va al final porque es independiente y no bloquea nada.

---

## Fases

| Fase | Contenido | Archivos principales |
|------|-----------|----------------------|
| F1 | Nombre del responsable del alta (auto + editable por admin) | `candidatos.py`, `establecimiento.ts`, `useEstablecimientos.ts`, `EstablecimientosList.tsx` |
| F3 | Historial de cambios desde el mapa | `candidatos.py`, `useEstablecimientos.ts`, `HistorialList.tsx`, `EstablecimientosInformalesPage.tsx` |
| F2 | Exportación Excel y PDF | `candidatos.py`, `useEstablecimientos.ts`, `EstablecimientosInformalesPage.tsx` |

---

## Decisiones técnicas

- **Historial solo en `guardar_tipo`**: la operación del mapa es la que necesita auditoría. Los cambios en la lista de establecimientos ya tienen `fecha` en el doc, no se duplica.
- **Colección separada `historial_cambios`**: no se modifica el doc del candidato para no inflar el cache en memoria. El historial se lee siempre directo de Firestore.
- **Excel en backend con openpyxl**: ya instalado, mismo patrón que canasta. No se agrega ninguna dependencia npm.
- **PDF con `window.print()`**: sin jspdf ni dependencia nueva. El usuario imprime o guarda como PDF desde el diálogo del sistema operativo.
- **Sin polling en historial**: `staleTime: 30_000` es suficiente. El historial no es tiempo real.
- **Fallback de nombre → email**: registros anteriores no tienen `registrado_por_nombre`; la UI muestra el email si el nombre no existe.
- **Edición inline del nombre (solo admin)**: click sobre la celda → `<input>` → blur guarda. Evita un modal extra para un dato de texto simple.
