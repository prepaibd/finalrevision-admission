from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.sql import func

from app.db import get_session
from app.deps import current_user
from app.errors import ApiError
from app.models import Progress, User
from app.schemas import ProgressChanges, UserOut

router = APIRouter(prefix="/me", tags=["me"])
MAX_KEYS = 20_000


@router.get("")
async def me(user: User = Depends(current_user)):
    return {"user": UserOut.model_validate(user)}


@router.get("/progress")
async def get_progress(user: User = Depends(current_user), db: AsyncSession = Depends(get_session)):
    row = (await db.execute(select(Progress).where(Progress.user_id == user.id))).scalar_one_or_none()
    return {"data": row.data if row else {}}


@router.post("/progress")
async def post_progress(body: ProgressChanges, user: User = Depends(current_user), db: AsyncSession = Depends(get_session)):
    """Merge a batch of per-question changes into the stored progress and return the result."""
    await db.execute(insert(Progress).values(user_id=user.id, data={}).on_conflict_do_nothing(index_elements=["user_id"]))
    row = (await db.execute(select(Progress).where(Progress.user_id == user.id).with_for_update())).scalar_one()
    data = dict(row.data)
    for key, mark in body.changes.items():
        if mark is None:
            data.pop(key, None)
            continue
        entry = dict(data.get(key, {}))
        fields = mark.model_fields_set
        if "p" in fields:
            entry.pop("p", None) if mark.p is None else entry.__setitem__("p", mark.p)
        if "b" in fields:
            entry.pop("b", None) if not mark.b else entry.__setitem__("b", True)
        if entry:
            data[key] = entry
        else:
            data.pop(key, None)
    if len(data) > MAX_KEYS:
        raise ApiError(413, "too_much_progress", "Too much saved progress.")
    row.data = data
    row.updated_at = func.now()
    await db.commit()
    return {"data": data}
