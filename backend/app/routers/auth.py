from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import get_session
from app.errors import RATE_LIMITED, ApiError
from app.models import User
from app.schemas import DevLogin, GoogleLogin, UserOut
from app.services import sessions
from app.services.google import GoogleIdentity, GoogleVerifier, InvalidToken, VerifierUnavailable, get_google_verifier
from app.services.limits import RateLimiter

router = APIRouter(prefix="/auth", tags=["auth"])
_limiter: RateLimiter | None = None


def rate_limit(request: Request) -> None:
    global _limiter
    per_min = get_settings().auth_rate_per_minute
    if _limiter is None or _limiter.per_minute != per_min:
        _limiter = RateLimiter(per_min)
    ip = request.client.host if request.client else "unknown"
    if not _limiter.allow(ip):
        raise RATE_LIMITED


def dev_login_enabled() -> bool:
    s = get_settings()
    return s.dev_login and not s.is_production


async def _sign_in(who: GoogleIdentity, request: Request, response: Response, db: AsyncSession) -> dict:
    # find or create (the upsert is safe if two first sign-ins race)
    await db.execute(insert(User).values(google_sub=who.sub, email=who.email, name=who.name, picture=who.picture)
                     .on_conflict_do_nothing(index_elements=["google_sub"]))
    user = (await db.execute(select(User).where(User.google_sub == who.sub))).scalar_one()
    user.email, user.name, user.picture = who.email, who.name, who.picture
    token = await sessions.create_session(db, user, request.headers.get("user-agent", ""))
    sessions.set_cookie(response, token)
    return {"user": UserOut.model_validate(user)}


@router.get("/config", dependencies=[Depends(rate_limit)])
async def auth_config():
    """What the browser needs to start sign-in. The client ID is public (it is in every sign-in page)."""
    return {"google_client_id": get_settings().google_client_id, "dev_login": dev_login_enabled()}


@router.post("/google", dependencies=[Depends(rate_limit)])
async def google_login(body: GoogleLogin, request: Request, response: Response,
                       db: AsyncSession = Depends(get_session), verifier: GoogleVerifier = Depends(get_google_verifier)):
    try:
        who = await verifier.verify(body.id_token)
    except InvalidToken:
        raise ApiError(401, "invalid_token", "Google sign-in could not be verified. Please try again.")
    except VerifierUnavailable:
        raise ApiError(503, "auth_unavailable", "Sign-in is unavailable right now. Please try again later.")
    return await _sign_in(who, request, response, db)


@router.post("/dev-login", dependencies=[Depends(rate_limit)])
async def dev_login(body: DevLogin, request: Request, response: Response, db: AsyncSession = Depends(get_session)):
    """Local testing only: 404 unless DEV_LOGIN=true and ENVIRONMENT is not production."""
    if not dev_login_enabled():
        raise ApiError(404, "not_found", "Not found.")
    who = GoogleIdentity(sub="dev:" + body.email.lower(), email=body.email.lower(),
                         name=body.name or body.email.split("@")[0])
    return await _sign_in(who, request, response, db)


@router.post("/logout")
async def logout(request: Request, response: Response, db: AsyncSession = Depends(get_session)):
    token = request.cookies.get(sessions.COOKIE)
    if token:
        await sessions.end_session(db, token)
    sessions.clear_cookie(response)
    return {"ok": True}
