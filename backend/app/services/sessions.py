"""Sign-in sessions. The cookie holds a random token; the database holds only a keyed hash of it."""
import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models import Session, User

COOKIE = "fr_session"


def hash_token(token: str) -> bytes:
    return hmac.new(get_settings().session_secret.encode(), token.encode(), hashlib.sha256).digest()


def now() -> datetime:
    return datetime.now(UTC)


async def create_session(db: AsyncSession, user: User, user_agent: str) -> str:
    token = secrets.token_urlsafe(32)
    db.add(Session(user_id=user.id, token_hash=hash_token(token), user_agent=user_agent[:300],
                   expires_at=now() + timedelta(days=get_settings().session_days)))
    await db.commit()
    return token


async def find_user(db: AsyncSession, token: str) -> tuple[Session, User] | None:
    row = (await db.execute(
        select(Session, User).join(User, User.id == Session.user_id)
        .where(Session.token_hash == hash_token(token), Session.expires_at > now())
    )).first()
    return (row[0], row[1]) if row else None


async def end_session(db: AsyncSession, token: str) -> None:
    await db.execute(delete(Session).where(Session.token_hash == hash_token(token)))
    await db.commit()


def set_cookie(response, token: str) -> None:
    s = get_settings()
    response.set_cookie(COOKIE, token, max_age=s.session_days * 86400, httponly=True, secure=s.cookie_secure,
                        samesite="lax", path="/")


def clear_cookie(response) -> None:
    s = get_settings()
    response.delete_cookie(COOKIE, path="/", httponly=True, secure=s.cookie_secure, samesite="lax")
