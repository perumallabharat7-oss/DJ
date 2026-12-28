from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from pydantic import BaseModel
from typing import List, Optional
import uuid

from database import SUPABASE_STORAGE_BUCKET, get_supabase

router = APIRouter(tags=["audio"])


def _safe_supabase():
    try:
        return get_supabase()
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


class PlaylistCreate(BaseModel):
    name: str
    user_id: Optional[str] = None


class PlaylistTrackAdd(BaseModel):
    track_id: str


@router.get("/tracks")
async def list_tracks(q: Optional[str] = None):
    sb = _safe_supabase()
    query = sb.table("tracks").select("*").order("created_at", desc=True)
    if q:
        safe = q.strip().replace("%", "").replace(",", "")
        query = query.or_(f"title.ilike.%{safe}%,artist.ilike.%{safe}%")
    res = query.execute()
    return {"tracks": res.data or []}


@router.post("/tracks/upload")
async def upload_track(
    file: UploadFile = File(...),
    title: str = Form(...),
    artist: str = Form("Unknown Artist"),
    remix: str = Form("Original Mix"),
    bpm: float = Form(124.0),
    musical_key: str = Form("8A"),
    duration: float = Form(0.0),
):
    filename = file.filename or "track.mp3"
    allowed_types = {"audio/mpeg", "audio/wav", "audio/x-wav", "audio/mp4", "audio/ogg", "audio/flac", "audio/aac"}
    if file.content_type not in allowed_types and not filename.lower().endswith(
        (".mp3", ".wav", ".ogg", ".m4a", ".flac", ".aac")
    ):
        raise HTTPException(status_code=400, detail="Unsupported audio format.")

    contents = await file.read()
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "mp3"
    storage_path = f"tracks/{uuid.uuid4()}.{ext}"

    sb = _safe_supabase()
    sb.storage.from_(SUPABASE_STORAGE_BUCKET).upload(
        path=storage_path,
        file=contents,
        file_options={"content-type": file.content_type or "audio/mpeg"},
    )
    public_url = sb.storage.from_(SUPABASE_STORAGE_BUCKET).get_public_url(storage_path)

    row = {
        "title": title,
        "artist": artist,
        "remix": remix,
        "bpm": bpm,
        "musical_key": musical_key,
        "duration": duration,
        "storage_path": storage_path,
        "audio_url": public_url,
    }
    res = sb.table("tracks").insert(row).execute()
    return {"track": (res.data or [row])[0]}


@router.delete("/tracks/{track_id}")
async def delete_track(track_id: str):
    sb = _safe_supabase()
    existing = sb.table("tracks").select("storage_path").eq("id", track_id).maybe_single().execute()
    if not existing or not existing.data:
        raise HTTPException(status_code=404, detail="Track not found.")
    if existing.data.get("storage_path"):
        sb.storage.from_(SUPABASE_STORAGE_BUCKET).remove([existing.data["storage_path"]])
    sb.table("tracks").delete().eq("id", track_id).execute()
    return {"deleted": track_id}


@router.get("/playlists")
async def list_playlists():
    sb = _safe_supabase()
    res = sb.table("playlists").select("*, playlist_tracks(track_id)").order("created_at").execute()
    return {"playlists": res.data or []}


@router.post("/playlists")
async def create_playlist(payload: PlaylistCreate):
    sb = _safe_supabase()
    res = sb.table("playlists").insert({"name": payload.name, "user_id": payload.user_id}).execute()
    return {"playlist": (res.data or [])[0]}


@router.post("/playlists/{playlist_id}/tracks")
async def add_track_to_playlist(playlist_id: str, payload: PlaylistTrackAdd):
    sb = _safe_supabase()
    sb.table("playlist_tracks").upsert(
        {"playlist_id": playlist_id, "track_id": payload.track_id}
    ).execute()
    return {"ok": True}
