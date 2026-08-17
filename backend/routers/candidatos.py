import uuid as _uuid
from collections import Counter
from datetime import datetime
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, HTTPException, Body, File, Form, Request, Response, UploadFile

from backend.core import cache
from backend.core.config import GCS_BUCKET, SLIM_FIELDS, UPLOADS_DIR
from backend.core.firebase import fdb, gcs_client

router = APIRouter()


@router.get("/api/cache-status")
def cache_status():
    """Devuelve el estado de carga del cache de candidatos."""
    return {
        "status":  cache._cache_progress,
        "count":   len(cache._cands_cache),
        "ready":   cache._cache_progress.startswith("ready"),
        "loading": cache._cache_loading,
    }


@router.get("/api/candidatos")
def get_candidatos(request: Request, limit: int = 0,
                   colonia: Optional[str] = None, tipo: Optional[str] = None):
    """Devuelve candidatos.
    - Sin filtros: respuesta pre-comprimida (O(1) CPU, ~380 KB con gzip).
    - Con filtros: filtra el cache en memoria y proyecta campos slim.
    """
    cache.get_candidatos()  # dispara carga en bg si es necesario

    if not colonia and not tipo and limit == 0:
        accept = request.headers.get("Accept-Encoding", "")
        with cache._slim_json_lock:
            if "gzip" in accept and cache._slim_json_gz:
                return Response(
                    content=cache._slim_json_gz,
                    media_type="application/json",
                    headers={"Content-Encoding": "gzip"},
                )
            return Response(content=cache._slim_json, media_type="application/json")

    # Ruta filtrada
    cands      = cache.get_candidatos()
    colonia_up = colonia.upper() if colonia else None
    result     = []
    for c in cands:
        if not c.get("es_informal"):
            continue
        if colonia_up:
            nombre_real = (c.get("colonia_nombre") or c.get("colonia_denue") or "").upper()
            if nombre_real != colonia_up:
                continue
        if tipo and c.get("tipo", "informal") != tipo:
            continue
        result.append({f: c[f] for f in SLIM_FIELDS if f in c})
        if limit > 0 and len(result) >= limit:
            break
    return result


@router.patch("/api/candidatos/{place_id:path}/tipo")
def guardar_tipo(place_id: str, body: dict = Body(...), request: Request = None):
    tipo = body.get("tipo")
    if not tipo:
        raise HTTPException(400, "tipo requerido")
    if not place_id:
        raise HTTPException(400, "place_id requerido")
    if fdb is None:
        raise HTTPException(503, "Firestore no disponible")

    uid: Optional[str] = None
    email: Optional[str] = None
    nombre_usuario: str = ""
    if request:
        hdr = request.headers.get("Authorization", "")
        if hdr.startswith("Bearer "):
            try:
                from firebase_admin import auth as fb_auth
                decoded = fb_auth.verify_id_token(hdr[7:])
                uid = decoded.get("uid")
                email = decoded.get("email")
                nombre_usuario = decoded.get("name", "")
            except Exception:
                pass

    fecha = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    doc_id = place_id.replace("/", "__")
    doc_ref = fdb.collection("candidatos").document(doc_id)
    doc_snap = doc_ref.get()
    tipo_anterior = doc_snap.to_dict().get("tipo") if doc_snap.exists else None
    update_data: dict = {"tipo": tipo, "fecha_actualizacion": fecha}
    es_campo = doc_snap.exists and doc_snap.to_dict().get("fuente") == "campo"
    if es_campo:
        # Docs de campo: sincronizar status y es_informal también
        update_data["status"] = tipo
        update_data["es_informal"] = tipo == "informal"
    doc_ref.update(update_data)
    if tipo_anterior != tipo:
        nombre_neg = doc_snap.to_dict().get("nombre", "") if doc_snap.exists else ""
        fdb.collection("historial_cambios").add({
            "place_id": place_id,
            "nombre": nombre_neg,
            "tipo_anterior": tipo_anterior,
            "tipo_nuevo": tipo,
            "fecha": fecha,
            "cambiado_por_uid": uid,
            "cambiado_por_email": email,
            "cambiado_por_nombre": nombre_usuario,
        })
    # Mutar el cache en memoria — buscar por place_id O por id (docs de campo)
    with cache._cache_lock:
        snap = list(cache._cands_cache)
    for c in snap:
        if c.get("place_id") == place_id or c.get("id") == place_id:
            c.update(update_data)
            break
    with cache._cache_lock:
        cache._cands_cache[:] = snap
    cache.rebuild_slim_json(snap)
    cache.save_disk_cache()
    return {"ok": True, "place_id": place_id, "tipo": tipo, "fecha_actualizacion": fecha}


@router.get("/api/candidatos/historial")
def get_historial():
    if fdb is None:
        raise HTTPException(503, "Firestore no disponible")
    try:
        docs = (
            fdb.collection("historial_cambios")
            .order_by("fecha", direction="DESCENDING")
            .limit(500)
            .stream()
        )
        return [{**doc.to_dict(), "id": doc.id} for doc in docs]
    except Exception as e:
        raise HTTPException(500, str(e))


def _fetch_historial():
    """Obtiene los registros de historial ordenados por fecha DESC."""
    docs = (
        fdb.collection("historial_cambios")
        .order_by("fecha", direction="DESCENDING")
        .limit(500)
        .stream()
    )
    return [{**doc.to_dict(), "id": doc.id} for doc in docs]


STATUS_LABELS = {
    "informal": "Informal",
    "en_proceso": "En proceso",
    "formal": "Formal",
    "cerrado": "Cerrado",
}


@router.get("/api/candidatos/historial/export/excel")
def export_historial_excel():
    if fdb is None:
        raise HTTPException(503, "Firestore no disponible")
    try:
        import openpyxl
        from openpyxl.styles import Font, PatternFill, Alignment
        from fastapi.responses import StreamingResponse
        import io
    except ImportError:
        raise HTTPException(503, "Instala openpyxl")

    rows = _fetch_historial()

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Historial"

    headers = ["Negocio", "Estado anterior", "Estado nuevo", "Fecha", "Realizado por (nombre)", "Realizado por (correo)"]
    azul = "1C3557"
    for col, h in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=h)
        cell.fill = PatternFill("solid", fgColor=azul)
        cell.font = Font(bold=True, color="FFFFFF")
        cell.alignment = Alignment(horizontal="center")

    for i, r in enumerate(rows, 2):
        ws.cell(row=i, column=1, value=r.get("nombre", "") or "—")
        ws.cell(row=i, column=2, value=STATUS_LABELS.get(r.get("tipo_anterior", ""), r.get("tipo_anterior", "") or "—"))
        ws.cell(row=i, column=3, value=STATUS_LABELS.get(r.get("tipo_nuevo", ""), r.get("tipo_nuevo", "") or "—"))
        ws.cell(row=i, column=4, value=r.get("fecha", "") or "—")
        ws.cell(row=i, column=5, value=r.get("cambiado_por_nombre", "") or "—")
        ws.cell(row=i, column=6, value=r.get("cambiado_por_email", "") or "—")

    for col, w in zip(range(1, 7), [35, 18, 18, 22, 30, 35]):
        ws.column_dimensions[ws.cell(row=1, column=col).column_letter].width = w

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    from fastapi.responses import StreamingResponse
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=historial_cambios.xlsx"},
    )


@router.get("/api/candidatos/historial/export/pdf")
def export_historial_pdf():
    if fdb is None:
        raise HTTPException(503, "Firestore no disponible")

    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.lib import colors
    from reportlab.lib.units import cm
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from fastapi.responses import StreamingResponse
    import io

    rows = _fetch_historial()

    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=landscape(A4),
        leftMargin=1.5*cm, rightMargin=1.5*cm,
        topMargin=2*cm, bottomMargin=2*cm,
        title="Historial de Cambios",
    )

    styles = getSampleStyleSheet()
    titulo = Paragraph(
        "<b>Historial de Cambios de Estado — Establecimientos</b>",
        ParagraphStyle("t", parent=styles["Normal"], fontSize=14, spaceAfter=6),
    )

    azul = colors.HexColor("#1C3557")
    gris = colors.HexColor("#F3F4F6")

    encabezados = ["Negocio", "Estado anterior", "Estado nuevo", "Fecha", "Nombre", "Correo"]
    data = [encabezados]
    for r in rows:
        data.append([
            r.get("nombre", "") or "—",
            STATUS_LABELS.get(r.get("tipo_anterior", ""), r.get("tipo_anterior", "") or "—"),
            STATUS_LABELS.get(r.get("tipo_nuevo", ""), r.get("tipo_nuevo", "") or "—"),
            r.get("fecha", "") or "—",
            r.get("cambiado_por_nombre", "") or "—",
            r.get("cambiado_por_email", "") or "—",
        ])

    # 26.7 cm disponibles en landscape A4
    col_widths = [5*cm, 3.2*cm, 3.2*cm, 4.3*cm, 4.5*cm, 6.5*cm]

    tabla = Table(data, colWidths=col_widths, repeatRows=1)
    tabla.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), azul),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), 8),
        ("ALIGN", (0, 0), (-1, 0), "CENTER"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, gris]),
        ("FONTSIZE", (0, 1), (-1, -1), 7.5),
        ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CCCCCC")),
        ("BOX", (0, 0), (-1, -1), 0.8, azul),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
    ]))

    doc.build([titulo, Spacer(1, 0.3*cm), tabla])
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=historial_cambios.pdf"},
    )


@router.get("/api/candidatos/campo/export/excel")
def export_establecimientos_excel():
    if fdb is None:
        raise HTTPException(503, "Firestore no disponible")
    try:
        import openpyxl
        from openpyxl.styles import Font, PatternFill, Alignment
        from fastapi.responses import StreamingResponse
        import io
    except ImportError:
        raise HTTPException(503, "Instala openpyxl: pip install openpyxl")

    docs = list(fdb.collection("candidatos").where("fuente", "==", "campo").limit(1000).stream())
    rows = [{**doc.to_dict(), "id": doc.id} for doc in docs]
    rows.sort(key=lambda d: d.get("fecha", ""), reverse=True)

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Establecimientos"

    headers = ["Nombre", "Estado", "Giro", "Dirección", "Notas", "Nombre responsable", "Correo", "Fecha"]
    header_fill = PatternFill("solid", fgColor="1C3557")
    header_font = Font(bold=True, color="FFFFFF")

    for col, h in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=h)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center")

    for row_idx, r in enumerate(rows, 2):
        ws.cell(row=row_idx, column=1, value=r.get("nombre", ""))
        ws.cell(row=row_idx, column=2, value=r.get("status", ""))
        ws.cell(row=row_idx, column=3, value=r.get("giro", ""))
        ws.cell(row=row_idx, column=4, value=r.get("direccion", ""))
        ws.cell(row=row_idx, column=5, value=r.get("notas", ""))
        ws.cell(row=row_idx, column=6, value=r.get("registrado_por_nombre", "") or "")
        ws.cell(row=row_idx, column=7, value=r.get("registrado_por_email", "") or "")
        ws.cell(row=row_idx, column=8, value=r.get("fecha", ""))

    col_widths = [35, 15, 20, 40, 40, 30, 30, 22]
    for col, w in enumerate(col_widths, 1):
        ws.column_dimensions[ws.cell(row=1, column=col).column_letter].width = w

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    from fastapi.responses import StreamingResponse
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=establecimientos.xlsx"},
    )


@router.get("/api/candidatos/campo/export/pdf")
def export_establecimientos_pdf():
    """Genera un PDF A4 horizontal con la tabla de establecimientos."""
    if fdb is None:
        raise HTTPException(503, "Firestore no disponible")

    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.lib import colors
    from reportlab.lib.units import cm
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.enums import TA_CENTER
    from fastapi.responses import StreamingResponse
    import io

    docs = list(fdb.collection("candidatos").where("fuente", "==", "campo").limit(1000).stream())
    rows = [{**doc.to_dict(), "id": doc.id} for doc in docs]
    rows.sort(key=lambda d: d.get("fecha", ""), reverse=True)

    buf = io.BytesIO()
    page_size = landscape(A4)
    doc = SimpleDocTemplate(
        buf,
        pagesize=page_size,
        leftMargin=1.5 * cm,
        rightMargin=1.5 * cm,
        topMargin=2 * cm,
        bottomMargin=2 * cm,
        title="Establecimientos Informales",
    )

    styles = getSampleStyleSheet()
    titulo = Paragraph(
        "<b>Establecimientos — Visitas de Campo</b>",
        ParagraphStyle("titulo", parent=styles["Normal"], fontSize=14, spaceAfter=6),
    )

    azul = colors.HexColor("#1C3557")
    gris = colors.HexColor("#F3F4F6")

    encabezados = ["Nombre", "Estado", "Giro", "Dirección", "Nombre responsable", "Correo", "Fecha"]
    data = [encabezados]
    for r in rows:
        data.append([
            r.get("nombre", "") or "—",
            r.get("status", "") or "—",
            r.get("giro", "") or "—",
            r.get("direccion", "") or "—",
            r.get("registrado_por_nombre", "") or "—",
            r.get("registrado_por_email", "") or "—",
            r.get("fecha", "") or "—",
        ])

    # landscape A4 = 29.7cm - 3cm márgenes = 26.7cm disponibles
    col_widths = [4*cm, 2.2*cm, 2.8*cm, 5.5*cm, 3.8*cm, 5*cm, 3.4*cm]

    tabla = Table(data, colWidths=col_widths, repeatRows=1)
    tabla.setStyle(TableStyle([
        # encabezado
        ("BACKGROUND", (0, 0), (-1, 0), azul),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), 8),
        ("ALIGN", (0, 0), (-1, 0), "CENTER"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        # filas alternas
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, gris]),
        ("FONTSIZE", (0, 1), (-1, -1), 7.5),
        ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
        # bordes
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CCCCCC")),
        ("BOX", (0, 0), (-1, -1), 0.8, azul),
        # padding
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        # ajuste de texto largo
        ("WORDWRAP", (0, 0), (-1, -1), True),
    ]))

    doc.build([titulo, Spacer(1, 0.3*cm), tabla])
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=establecimientos.pdf"},
    )


@router.get("/api/candidatos/campo/conteos")
def conteos_campo():
    """Cuenta los registros de campo por status para el ajuste del calculador."""
    if fdb is None:
        raise HTTPException(503, "Firestore no disponible")
    try:
        docs = fdb.collection("candidatos").where("fuente", "==", "campo").limit(500).stream()
        conteos: dict[str, int] = {"informal": 0, "en_proceso": 0, "formal": 0, "cerrado": 0}
        for doc in docs:
            s = doc.to_dict().get("status", "informal")
            if s in conteos:
                conteos[s] += 1
        return conteos
    except Exception as e:
        raise HTTPException(500, str(e))


@router.get("/api/candidatos/campo")
def get_candidatos_campo():
    """Lista todos los establecimientos registrados en campo (fuente=campo)."""
    if fdb is None:
        raise HTTPException(503, "Firestore no disponible")
    try:
        docs = fdb.collection("candidatos").where("fuente", "==", "campo").limit(500).stream()
        result = [{**doc.to_dict(), "id": doc.id} for doc in docs]
        # Ordenar por fecha descendente en memoria (evita índice compuesto en Firestore)
        result.sort(key=lambda d: d.get("fecha", ""), reverse=True)
        return result
    except Exception as e:
        raise HTTPException(500, str(e))


@router.post("/api/candidatos/campo")
async def crear_candidato_campo(
    request: Request,
    nombre: str = Form(...),
    status: str = Form("informal"),
    lat: float = Form(...),
    lng: float = Form(...),
    direccion: str = Form(""),
    giro: str = Form(""),
    notas: str = Form(""),
    foto: Optional[UploadFile] = File(None),
    nombre_asesor: str = Form(""),
):
    """Registra un establecimiento encontrado en campo dentro de la colección candidatos."""
    if fdb is None:
        raise HTTPException(503, "Firestore no disponible")

    uid: Optional[str] = None
    email: Optional[str] = None
    nombre_usuario: str = ""
    hdr = request.headers.get("Authorization", "")
    if hdr.startswith("Bearer "):
        try:
            from firebase_admin import auth as fb_auth
            decoded = fb_auth.verify_id_token(hdr[7:])
            uid = decoded.get("uid")
            email = decoded.get("email")
            nombre_usuario = decoded.get("name", "")
        except Exception:
            pass
    # El nombre del asesor viene del formulario; si no se especificó, usar el del token.
    nombre_responsable = nombre_asesor.strip() or nombre_usuario

    foto_url = None
    if foto and foto.filename:
        data_bytes = await foto.read()
        content_type = foto.content_type or "image/jpeg"
        ext = Path(foto.filename).suffix.lower() or ".jpg"
        fname = f"campo_{_uuid.uuid4().hex}{ext}"
        try:
            blob = gcs_client.bucket(GCS_BUCKET).blob(fname)
            blob.upload_from_string(data_bytes, content_type=content_type)
            foto_url = f"/uploads/{fname}"
        except Exception as e:
            print(f"  [Storage] GCS upload fallido: {e}")
            dest = UPLOADS_DIR / fname
            dest.write_bytes(data_bytes)
            foto_url = f"/uploads/{fname}"

    # tipo y es_informal derivados del status para que el cache los interprete igual
    # que los candidatos de GMaps
    tipo_map = {"informal": None, "en_proceso": "en_proceso", "formal": "formal", "cerrado": "cerrado"}
    es_informal = status == "informal"

    tipo_val = tipo_map.get(status)
    doc: dict = {
        "fuente": "campo",
        "status": status,
        "es_informal": es_informal,
        "nombre": nombre,
        "lat": lat,
        "lng": lng,
        "direccion": direccion,
        "giro": giro,
        "notas": notas,
        "foto_url": foto_url,
        "registrado_por_uid": uid,
        "registrado_por_email": email,
        "registrado_por_nombre": nombre_responsable,
        "fecha": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    }
    if tipo_val is not None:
        doc["tipo"] = tipo_val
    try:
        _, doc_ref = fdb.collection("candidatos").add(doc)
        # Insertar en cache en memoria para que el mapa lo muestre sin reload
        doc_cache = {**doc, "id": doc_ref.id}
        with cache._cache_lock:
            cache._cands_cache.append(doc_cache)
            snap = list(cache._cands_cache)
        # Síncrono: el slim JSON debe estar listo antes de devolver la respuesta,
        # para que el frontend al invalidar el query reciba datos frescos.
        cache.rebuild_slim_json(snap)
        cache.save_disk_cache()
        return {**doc, "ok": True, "id": doc_ref.id}
    except Exception as e:
        raise HTTPException(500, str(e))


@router.patch("/api/candidatos/campo/{doc_id}/status")
def actualizar_status_campo(doc_id: str, body: dict = Body(...)):
    """Cambia el status de un establecimiento registrado en campo."""
    if fdb is None:
        raise HTTPException(503, "Firestore no disponible")
    status = body.get("status")
    if status not in ("informal", "en_proceso", "formal", "cerrado"):
        raise HTTPException(400, "status inválido")
    try:
        ref = fdb.collection("candidatos").document(doc_id)
        snap_doc = ref.get()
        if not snap_doc.exists or snap_doc.to_dict().get("fuente") != "campo":
            raise HTTPException(404, "Registro de campo no encontrado")
        tipo_map = {"informal": None, "en_proceso": "en_proceso", "formal": "formal", "cerrado": "cerrado"}
        es_informal = status == "informal"
        fecha = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        ref.update({"status": status, "tipo": tipo_map.get(status), "es_informal": es_informal, "fecha_actualizacion": fecha})
        tipo_val = tipo_map.get(status)
        with cache._cache_lock:
            for c in cache._cands_cache:
                if c.get("id") == doc_id:
                    c["status"] = status
                    c["es_informal"] = es_informal
                    c["fecha_actualizacion"] = fecha
                    if tipo_val is not None:
                        c["tipo"] = tipo_val
                    else:
                        c.pop("tipo", None)
                    break
            snap_list = list(cache._cands_cache)
        cache.rebuild_slim_json(snap_list)
        cache.save_disk_cache()
        return {"ok": True, "id": doc_id, "status": status}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, str(e))


@router.patch("/api/candidatos/campo/{doc_id}/info")
def actualizar_info_campo(doc_id: str, body: dict = Body(...)):
    """Actualiza nombre del negocio y/o giro (admin y técnico pueden editar)."""
    if fdb is None:
        raise HTTPException(503, "Firestore no disponible")
    campos_permitidos = {"nombre", "giro"}
    update_data = {k: v for k, v in body.items() if k in campos_permitidos and isinstance(v, str)}
    if not update_data:
        raise HTTPException(400, "Nada que actualizar")
    try:
        ref = fdb.collection("candidatos").document(doc_id)
        snap = ref.get()
        if not snap.exists or snap.to_dict().get("fuente") != "campo":
            raise HTTPException(404, "Registro de campo no encontrado")
        ref.update(update_data)
        with cache._cache_lock:
            for c in cache._cands_cache:
                if c.get("id") == doc_id:
                    c.update(update_data)
                    break
        return {"ok": True}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, str(e))


@router.patch("/api/candidatos/campo/{doc_id}/nombre")
def actualizar_nombre_responsable(doc_id: str, body: dict = Body(...), request: Request = None):
    from backend.core.auth import require_admin
    require_admin(request)
    if fdb is None:
        raise HTTPException(503, "Firestore no disponible")
    nombre = body.get("nombre", "").strip()
    try:
        ref = fdb.collection("candidatos").document(doc_id)
        snap = ref.get()
        if not snap.exists or snap.to_dict().get("fuente") != "campo":
            raise HTTPException(404, "Registro de campo no encontrado")
        ref.update({"registrado_por_nombre": nombre})
        with cache._cache_lock:
            for c in cache._cands_cache:
                if c.get("id") == doc_id:
                    c["registrado_por_nombre"] = nombre
                    break
        return {"ok": True}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, str(e))


@router.delete("/api/candidatos/campo/{doc_id}")
def eliminar_candidato_campo(doc_id: str):
    """Elimina un establecimiento registrado en campo."""
    if fdb is None:
        raise HTTPException(503, "Firestore no disponible")
    try:
        ref = fdb.collection("candidatos").document(doc_id)
        snap = ref.get()
        if not snap.exists or snap.to_dict().get("fuente") != "campo":
            raise HTTPException(404, "Registro de campo no encontrado")
        ref.delete()
        # Quitar del cache en memoria
        with cache._cache_lock:
            cache._cands_cache[:] = [c for c in cache._cands_cache if c.get("id") != doc_id]
            new_snap = list(cache._cands_cache)
        cache.rebuild_slim_json(new_snap)
        cache.save_disk_cache()
        return {"ok": True}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, str(e))


@router.get("/api/colonias")
def get_colonias():
    """Devuelve nombres reales de colonia OSM con conteo de candidatos informales."""
    cands  = cache.get_candidatos()
    counts = Counter(
        (c.get("colonia_nombre") or c.get("colonia_denue") or "").strip().upper()
        for c in cands if c.get("es_informal")
    )
    return [
        {"id": nombre, "nombre": nombre.title(), "count": cnt}
        for nombre, cnt in sorted(counts.items())
        if nombre
    ]
