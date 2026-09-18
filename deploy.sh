#!/usr/bin/env bash
# deploy.sh — Despliega GeoFormal en Cloud Run (canaco-info)
# Uso: bash deploy.sh

set -e

# Cargar variables locales (nunca se commitean)
if [ -f .env ]; then
  set -a && source .env && set +a
fi

PROJECT="canaco-info"
SERVICE="geoformal"
REGION="us-central1"
IMAGE="us-central1-docker.pkg.dev/${PROJECT}/cloud-run-source-deploy/${SERVICE}"

echo "=== Build ==="
gcloud builds submit \
  --tag="${IMAGE}" \
  --project="${PROJECT}" \
  --region="${REGION}" \
  .

# Obtener el digest exacto del :latest recién pusheado
DIGEST=$(gcloud artifacts docker images describe "${IMAGE}" \
  --project="${PROJECT}" \
  --format="value(image_summary.digest)" 2>/dev/null)
echo "Digest: ${DIGEST}"

echo "=== Deploy ==="
gcloud run deploy "${SERVICE}" \
  --image="${IMAGE}@${DIGEST}" \
  --region="${REGION}" \
  --project="${PROJECT}" \
  --service-account=firebase-adminsdk-fbsvc@canaco-info.iam.gserviceaccount.com \
  --allow-unauthenticated \
  --max-instances=100 \
  --min-instances=0 \
  --cpu=2 \
  --memory=2Gi \
  --concurrency=160 \
  --timeout=300 \
  --set-env-vars="GOOGLE_MAPS_API_KEY=${GOOGLE_MAPS_API_KEY}"

echo ""
echo "=== LISTO ==="
gcloud run services describe "${SERVICE}" \
  --region="${REGION}" \
  --project="${PROJECT}" \
  --format="value(status.url)"
