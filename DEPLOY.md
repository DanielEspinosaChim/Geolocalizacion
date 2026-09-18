# Deploy — GeoFormal

Despliega la app completa (frontend React + backend FastAPI, en un solo contenedor) a Cloud Run.

- **Proyecto GCP:** `canaco-info` (el mismo proyecto donde viven Firestore, Auth y el bucket de fotos — todo consolidado en un solo lugar)
- **Servicio:** `geoformal`
- **Región:** `us-central1`

## Requisitos (una sola vez)

1. Tener instalado el [Google Cloud CLI](https://cloud.google.com/sdk/docs/install).
2. Autenticarte:
   ```
   gcloud auth login
   ```
   (abre el navegador, inicia sesión con la cuenta que tiene acceso al proyecto `canaco-info`).
3. Tener un archivo `.env` en la raíz del repo con:
   ```
   GOOGLE_MAPS_API_KEY=tu_api_key_aquí
   ```
   El script lo lee de ahí — sin esto, el deploy falla antes de empezar.

## Cómo desplegar

Desde la raíz del repo (`c:\Users\danye\OneDrive\Documentos\Geolocalizacion`):

**Windows (PowerShell):**
```powershell
.\deploy.ps1
```

**Mac/Linux/Git Bash:**
```bash
bash deploy.sh
```

Cualquiera de los dos hace lo mismo:
1. **Build**: `gcloud builds submit` construye la imagen Docker (frontend con `pnpm build` + backend Python) y la sube al Artifact Registry del proyecto.
2. **Deploy**: `gcloud run deploy` publica esa imagen exacta (por digest, no por `:latest`) en Cloud Run.
3. Al final imprime la URL pública del servicio.

Tarda varios minutos (el build del frontend + la subida de la imagen son lo más lento).

## Problemas comunes

- **`Reauthentication failed. cannot prompt during non-interactive execution.`**
  El token de `gcloud` expiró. Corre `gcloud auth login` de nuevo y reintenta.

- **`GOOGLE_MAPS_API_KEY no encontrada en .env`**
  Falta o está mal escrita la línea en `.env` (revisa que no tenga comillas ni espacios extra).

- **Verificar que quedó bien:**
  ```
  gcloud run services describe geoformal --region=us-central1 --project=canaco-info --format="value(status.url)"
  ```
  Abre esa URL y prueba login + un flujo básico (mapa, campañas).

## Rollback

Cloud Run guarda todas las revisiones anteriores. Para volver a la anterior:
```
gcloud run services update-traffic geoformal --region=us-central1 --project=canaco-info --to-revisions=REVISION_ANTERIOR=100
```
Lista las revisiones disponibles con:
```
gcloud run revisions list --service=geoformal --region=us-central1 --project=canaco-info
```
