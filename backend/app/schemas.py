import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class GoogleLogin(BaseModel):
    id_token: str = Field(min_length=20, max_length=4096)


class DevLogin(BaseModel):
    email: str = Field(min_length=3, max_length=200, pattern=r"^[^@\s]+@[^@\s]+$")
    name: str = Field(default="", max_length=100)


class UserOut(BaseModel):
    model_config = {"from_attributes": True}
    id: str
    email: str
    name: str
    picture: str

    @field_validator("id", mode="before")
    @classmethod
    def _id(cls, v):
        return str(v)


# key = "<set>|<MCQ|Written>|<week or exam label>|<question number>", exactly as the site builds it
KEY_RE = re.compile(r"^[A-Za-z0-9]{1,3}\|(MCQ|Written)\|[^|]{1,100}\|\d{1,4}$")


class Mark(BaseModel):
    """A change to one question. Omitted fields are left alone; null clears them."""
    p: Literal["A", "B", "C", "D"] | None = None
    b: bool | None = None
    model_config = {"extra": "forbid"}


class ProgressChanges(BaseModel):
    changes: dict[str, Mark | None] = Field(max_length=2000)

    @field_validator("changes")
    @classmethod
    def _keys(cls, v):
        for k in v:
            if not KEY_RE.match(k):
                raise ValueError(f"bad key: {k!r}")
        return v
