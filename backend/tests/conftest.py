"""Tests run against a real PostgreSQL 17:
   docker run -d --name fr-testdb -e POSTGRES_PASSWORD=t -e POSTGRES_DB=t -p 55432:5432 postgres:17
   TEST_DATABASE_URL=postgresql+asyncpg://postgres:t@localhost:55432/t pytest
"""
import os

os.environ.setdefault("DATABASE_URL", os.environ.get("TEST_DATABASE_URL", "postgresql+asyncpg://postgres:t@localhost:55432/t"))
os.environ["SESSION_SECRET"] = "x" * 40
os.environ["COOKIE_SECURE"] = "false"
os.environ["DEV_LOGIN"] = "false"
os.environ["ENVIRONMENT"] = "development"
os.environ["CONTENT_PATH"] = os.path.join(os.path.dirname(__file__), "..", "..", "content", "qdata.json")

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from app.config import get_settings
from app.db import dispose_engine, get_engine
from app.main import create_app
from app.models import Base
from app.services.google import GoogleIdentity, InvalidToken, get_google_verifier


class FakeVerifier:
    async def verify(self, token: str) -> GoogleIdentity:
        if token.startswith("good:"):
            email = token.split(":", 1)[1].split("#")[0]   # "#..." is padding to satisfy the length check
            return GoogleIdentity(sub="g-" + email, email=email, name=email.split("@")[0].title(), picture="https://x/p.png")
        raise InvalidToken("bad")


@pytest_asyncio.fixture
async def app():
    get_settings.cache_clear()
    await dispose_engine()
    eng = get_engine()
    async with eng.begin() as c:
        await c.execute(text("create extension if not exists pgcrypto"))
        await c.run_sync(Base.metadata.drop_all)
        await c.run_sync(Base.metadata.create_all)
    a = create_app()
    a.dependency_overrides[get_google_verifier] = lambda: FakeVerifier()
    async with a.router.lifespan_context(a):
        yield a
    await dispose_engine()


@pytest_asyncio.fixture
async def client(app):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", headers={"X-FR": "1"}) as c:
        yield c


@pytest_asyncio.fixture
async def signed_in(client):
    r = await client.post("/api/auth/google", json={"id_token": "good:alice@example.com#" + "x" * 10})
    assert r.status_code == 200, r.text
    return client
