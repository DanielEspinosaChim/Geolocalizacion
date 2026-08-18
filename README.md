# GeoFormal — backend

API en FastAPI para el sistema de geolocalización de formalización empresarial de
CANACO SERVYTUR Mérida. Cruza datos de Google Places, DENUE (INEGI) y visitas de
campo para identificar comercios informales, calcular rutas de visita optimizadas,
estimar el índice de informalidad y dar seguimiento a campañas de formalización.

> El frontend (React) vive en su propio repositorio: **[geoformal-frontend](https://github.com/Techmaleon/geoformal-frontend)**.
> Este repo es solo el backend; en producción ambos se despliegan como un único
> contenedor (ver [`DEPLOY.md`](DEPLOY.md)).

## Stack

Python 3.12 · FastAPI · Uvicorn · Firebase Admin (Auth + Firestore) · Google Cloud
Storage · pandas / geopandas / scikit-learn / xgboost para el modelado de
informalidad · OSRM (ruteo) vía llamada HTTP pública.

## Estructura

```
backend/
  server.py           # instancia FastAPI, monta routers y CORS
  core/
    auth.py            # verificación de tokens Firebase, roles (admin/técnico)
    cache.py            # cache en memoria + disco de candidatos (Firestore → JSON slim)
    firebase.py         # inicialización Admin SDK / Firestore / GCS
    config.py           # rutas de datos, constantes
    helpers.py
  routers/
    candidatos.py        # listado, filtros, exportes, historial de cambios
    establecimientos_informales.py  # alta/edición de negocios capturados en campo
    campanas.py           # campañas de visita, plantillas, negocios asignados
    ruta.py                # cálculo de ruta óptima (TSP + OSRM) y reporte de visita
    metricas.py            # predicciones, índice de informalidad, validación de cruce
    geo.py                  # geojson de zonas/colonias/AGEBs/municipios
    admin.py                  # usuarios, roles, asignación de campañas
    canasta.py                 # canasta básica (precios, comparativos mensuales)
app.py                # entrypoint: python app.py → uvicorn en :8765
data/                 # datasets procesados (DENUE, INEGI, modelos entrenados)
scripts/              # scripts de preparación de datos / migraciones
spec/                 # specs de features (spec-driven development)
```

## Configuración local

1. Python 3.12+ y `pip install -r requirements.txt` (o `requirements.prod.txt` para
   producción, sin las libs de entrenamiento de modelos).
2. Copia `.env.example` a `.env` y define las credenciales de GCP:
   ```
   GOOGLE_APPLICATION_CREDENTIALS=service_account.json
   ```
   Descarga ese `service_account.json` desde la consola de GCP (proyecto `videoimet`)
   y colócalo en la raíz del repo. **Nunca se sube a git** (ver `.gitignore`).
3. Arranca el servidor:
   ```bash
   python app.py
   # → http://localhost:8765
   ```

El primer arranque carga el cache de candidatos desde Firestore en segundo plano
(hay un warm-start desde disco si `data/procesado/candidatos_slim_cache.json.gz`
ya existe, para no esperar el refresh completo).

## Autenticación

Los endpoints (salvo `/`, `/docs` y health checks) requieren un Bearer token de
Firebase Auth. Los roles (`admin` / `tecnico`) se leen del custom claim `role` del
token y determinan qué rutas/acciones ve cada usuario (ver `backend/core/auth.py`).

## Desarrollo junto al frontend

El frontend corre por separado con Vite y su proxy `/api` apunta al backend. Ver el
README del repo `geoformal-frontend` para el detalle; en resumen:

```bash
python app.py          # backend en :8765
# en el repo del frontend:
pnpm dev                # frontend en :5174, proxy /api → backend
```

## Despliegue

Producción corre en Cloud Run como un único contenedor (el `Dockerfile` construye el
frontend con `pnpm build` y lo sirve como estático desde FastAPI). Pasos completos y
troubleshooting en [`DEPLOY.md`](DEPLOY.md).
