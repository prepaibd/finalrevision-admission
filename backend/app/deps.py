"""Shared FastAPI dependencies: the signed-in user."""
from datetime import timedelta

from fastapi import Depends, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import get_session
from app.errors import UNAUTHENTICATED
from app.models import User
from app.services import sessions


async def current_user(request: Request, response: Response, db: AsyncSession = Depends(get_session)) -> User:
    token = request.cookies.get(sessions.COOKIE)
    found = await sessions.find_user(db, token) if token else None
    if not found:
        raise UNAUTHENTICATED
    session, user = found
    now = sessions.now()
    full = timedelta(days=get_settings().session_days)
    changed = False
    if session.expires_at - now < full - timedelta(hours=1):       # sliding window, at most one write an hour
        session.expires_at = now + full
        sessions.set_cookie(response, token)
        changed = True
    if now - user.last_seen_at > timedelta(hours=1):
        user.last_seen_at = now
        changed = True
    if changed:
        await db.commit()
    return user
