from datetime import datetime
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, HTTPException, Form, UploadFile, File
from firebase_admin import auth as fb_auth
from fastapi import Request

from backend.core.config import UPLOADS_DIR, GCS_BUCKET
from backend.core.firebase import fdb, gcs_client

router = APIRouter()

COLLECTION = "establecimientos_informales"


@router.get("/api/establecimientos-informales")
def get_establecimientos(limit: int = 200):
    if fdb is None:
        raise HTTPException(503, "Firestore no disponible")
    try:
        docs = (
            fdb.collection(COLLECTION)
            .order_by("fecha", direction="DESCENDING")
            .limit(limit)
            .stream()
        )
        return [{**doc.to_dict(), "id": doc.id} for doc in docs]
    except Exception as e:
        raise HTTPException(500, str(e))


@router.post("/api/establecimientos-informales")
async def crear_establecimiento(
    request: Request,
    nombre: str = Form(...),
    status: str = Form("informal"),
    lat: float = Form(...),
    lng: float = Form(...),
    direccion: str = Form(""),
    giro: str = Form(""),
    notas: str = Form(""),
    foto: Optional[UploadFile] = File(None),
):
    if fdb is None:
        raise HTTPException(503, "Firestore no disponible")

    # Obtener uid del usuario desde el token (ya validado por el middleware)
    uid: Optional[str] = None
    email: Optional[str] = None
    hdr = request.headers.get("Authorization", "")
    if hdr.startswith("Bearer "):
        try:
            decoded = fb_auth.verify_id_token(hdr[7:])
            uid = decoded.get("uid")
            email = decoded.get("email")
        except Exception:
            pass

    foto_url = None
    if foto and foto.filename:
        import uuid as _uuid

        data_bytes = await foto.read()
        content_type = foto.content_type or "image/jpeg"
        ext = Path(foto.filename).suffix.lower() or ".jpg"
        fname = f"establecimiento_{_uuid.uuid4().hex}{ext}"
        try:
            blob = gcs_client.bucket(GCS_BUCKET).blob(fname)
            blob.upload_from_string(data_bytes, content_type=content_type)
            foto_url = f"/uploads/{fname}"
        except Exception as e:
            print(f"  [Storage] GCS upload fallido: {e}")
            dest = UPLOADS_DIR / fname
            dest.write_bytes(data_bytes)
            foto_url = f"/uploads/{fname}"

    try:
        doc = {
            "nombre": nombre,
            "status": status,
            "lat": lat,
            "lng": lng,
            "direccion": direccion,
            "giro": giro,
            "notas": notas,
            "foto_url": foto_url,
            "registrado_por_uid": uid,
            "registrado_por_email": email,
            "fecha": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        }
        _, doc_ref = fdb.collection(COLLECTION).add(doc)
        return {**doc, "ok": True, "id": doc_ref.id}
    except Exception as e:
        raise HTTPException(500, str(e))


@router.delete("/api/establecimientos-informales/{est_id}")
def eliminar_establecimiento(est_id: str):
    if fdb is None:
        raise HTTPException(503, "Firestore no disponible")
    try:
        fdb.collection(COLLECTION).document(est_id).delete()
        return {"ok": True}
    except Exception as e:
        raise HTTPException(500, str(e))
