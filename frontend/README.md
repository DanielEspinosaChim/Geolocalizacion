# GeoFormal — frontend

SPA en React para el sistema de geolocalización de formalización empresarial de
CANACO SERVYTUR Mérida: mapa de candidatos a informalidad, rutas de visita
optimizadas, campañas de campo, índice de informalidad, canasta básica y
administración de usuarios.

> El backend (FastAPI) vive en su propio repositorio: **[geoformal-backend](https://github.com/Techmaleon/geoformal-backend)**.
> En producción, este frontend se compila (`pnpm build`) y el backend lo sirve
> como estático — no hay servidor Node en producción.

## Stack

React 19 · TypeScript estricto · Vite 6 · React Router v7 (loaders como guardias
de ruta) · TanStack Query v5 · Axios centralizado · Tailwind v3 con design tokens ·
Firebase Auth · Leaflet / React-Leaflet (mapa) · Vitest + Testing Library · pnpm.

## Arquitectura

Dirección de dependencia: `app → features → shared → core`. Las fronteras las
aplica ESLint (`eslint-plugin-boundaries`) — romperlas es error de lint, no solo
convención.

```
src/
  app/        composition root: providers, router, layout. Sin lógica de negocio.
  features/   el dominio: candidatos, campanas, rutas, indice, canasta,
              establecimientos-informales, admin, auth, predicciones, reportes...
              Cada feature: api/ (hooks TanStack Query), components/, model/,
              routes/.
  shared/     UI y utilidades agnósticas al dominio (Button, Modal, Table, toasts,
              helpers de geo, cliente Axios genérico).
  core/       infraestructura: api (interceptores, auth header), auth (sesión,
              roles, guardias), query (QueryClient), config.
```

## Requisitos

Node ≥ 20, pnpm ≥ 9 (el repo fija `pnpm@11.9.0` vía `packageManager`).

## Desarrollo local

```bash
pnpm install
pnpm dev          # http://localhost:5174 (puerto fijo, strictPort)
```

El proxy `/api` de Vite reenvía al backend (por defecto `http://localhost:8080`,
sobreescribible con `VITE_API_PROXY`). Necesitas el backend corriendo aparte — ver
el README del repo `geoformal-backend`:

```bash
# repo del backend:
python app.py                              # backend en :8765
# este repo:
VITE_API_PROXY=http://localhost:8765 pnpm dev   # si el backend no está en :8080
```

Copia `.env.example` a `.env.local` para la config de Firebase (claves públicas del
cliente, no son secretas pero varían por entorno):

```
VITE_API_BASE_URL=/api
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_APP_ID=...
```

## Comandos

```bash
pnpm dev         # servidor de desarrollo
pnpm typecheck   # tsc -b — sin emitir, solo verifica tipos
pnpm lint        # ESLint (incluye fronteras de arquitectura y límites de tamaño)
pnpm test        # vitest run — suite completa
pnpm test:watch  # vitest en modo watch
pnpm build       # typecheck + build de producción (dist/)
pnpm format      # prettier + orden de clases Tailwind
```

## Autenticación y roles

Firebase Auth (correo/contraseña). El token se adjunta en cada request vía
interceptor de Axios (`core/api`) y se refresca automáticamente. Dos roles:
`admin` (acceso completo) y `tecnico` (Ruta, Reportes, Campañas y
Establecimientos — ver `NavTabs.tsx`). Las rutas protegidas usan loaders de React
Router (`requireAuth` / `requireRole`).

## Testing

Vitest + Testing Library, ambiente `jsdom`. Los tests viven junto al código que
prueban (`Componente.test.tsx`). No hay mocks globales de red: cada test mockea el
módulo de API que necesita con `vi.mock`.

## Despliegue

No hay despliegue independiente del frontend: se construye dentro del `Dockerfile`
del backend (`pnpm build` → `dist/`) y se publica junto con la API como un único
contenedor en Cloud Run. Ver `DEPLOY.md` en el repo del backend.
