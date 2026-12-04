from fastapi import APIRouter, Depends, Response
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session

router = APIRouter(tags=["health"])


@router.api_route("/health", methods=["GET", "HEAD"])
async def health():
    return {"ok": True}


@router.get("/health/db")
async def health_db(response: Response, db: AsyncSession = Depends(get_session)):
    try:
        await db.execute(text("select 1"))
    except Exception:
        response.status_code = 503
        return {"ok": False}
    return {"ok": True}
