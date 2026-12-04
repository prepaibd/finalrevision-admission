"""The question bank. Only signed-in users can fetch it (it is not a public file)."""
import gzip
import hashlib
import logging
from pathlib import Path

from fastapi import APIRouter, Depends, Request, Response

from app.config import get_settings
from app.deps import current_user
from app.models import User

log = logging.getLogger("finalrevision")
router = APIRouter(tags=["content"])


class Content:
    def __init__(self, raw: bytes):
        self.raw = raw
        self.gz = gzip.compress(raw, 6)
        self.etag = '"' + hashlib.sha1(raw).hexdigest()[:16] + '"'


def load_content(path: str) -> Content:
    raw = Path(path).read_bytes()
    c = Content(raw)
    log.info("content loaded: %.1f MB raw, %.1f MB gzip", len(raw) / 1e6, len(c.gz) / 1e6)
    return c


@router.get("/content")
async def content(request: Request, user: User = Depends(current_user)):
    c: Content = request.app.state.content
    headers = {"ETag": c.etag, "Cache-Control": "private, no-cache", "Vary": "Accept-Encoding, Cookie"}
    if request.headers.get("if-none-match") == c.etag:
        return Response(status_code=304, headers=headers)
    if "gzip" in request.headers.get("accept-encoding", ""):
        return Response(c.gz, media_type="application/json", headers={**headers, "Content-Encoding": "gzip"})
    return Response(c.raw, media_type="application/json", headers=headers)
