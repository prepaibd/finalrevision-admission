import gzip
import json

import pytest
from httpx import ASGITransport, AsyncClient

from app.config import get_settings

async def test_health(client):
    assert (await client.get("/api/health")).json() == {"ok": True}
    assert (await client.get("/api/health/db")).status_code == 200


async def test_auth_config(client):
    r = await client.get("/api/auth/config")
    assert r.status_code == 200 and r.json()["dev_login"] is False


async def test_requires_sign_in(client):
    for path in ("/api/me", "/api/me/progress", "/api/content"):
        assert (await client.get(path)).status_code == 401


async def test_csrf_header_required_on_post(app):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        r = await c.post("/api/auth/logout")
        assert r.status_code == 403 and r.json()["error"]["code"] == "csrf"


async def test_bad_google_token_rejected(client):
    r = await client.post("/api/auth/google", json={"id_token": "nope" * 10})
    assert r.status_code == 401 and "fr_session" not in r.cookies


async def test_google_login_creates_user_and_cookie(client):
    r = await client.post("/api/auth/google", json={"id_token": "good:bob@example.com" + "#" + "-" * 12})
    assert r.status_code == 200
    assert r.json()["user"]["email"] == "bob@example.com" and r.json()["user"]["picture"]
    assert "httponly" in r.headers["set-cookie"].lower()
    me = await client.get("/api/me")
    assert me.status_code == 200 and me.json()["user"]["email"] == "bob@example.com"
    # signing in again reuses the same user
    r2 = await client.post("/api/auth/google", json={"id_token": "good:bob@example.com" + "#" + "-" * 12})
    assert r2.json()["user"]["id"] == r.json()["user"]["id"]


async def test_logout_ends_session(signed_in):
    c = signed_in
    assert (await c.get("/api/me")).status_code == 200
    assert (await c.post("/api/auth/logout")).status_code == 200
    c.cookies.clear()
    assert (await c.get("/api/me")).status_code == 401


async def test_logout_invalidates_old_token(signed_in):
    c = signed_in
    old = c.cookies.get("fr_session")
    await c.post("/api/auth/logout")
    c.cookies.set("fr_session", old)
    assert (await c.get("/api/me")).status_code == 401


async def test_content_gzip_and_etag(signed_in):
    c = signed_in
    r = await c.get("/api/content", headers={"Accept-Encoding": "gzip"})
    assert r.status_code == 200 and r.headers["content-encoding"] == "gzip"
    data = r.json()                                   # httpx decodes gzip
    assert set(data) == {"1", "2", "FA", "F1", "F2"}
    r2 = await c.get("/api/content", headers={"If-None-Match": r.headers["etag"]})
    assert r2.status_code == 304


async def test_progress_merge(signed_in):
    c = signed_in
    assert (await c.get("/api/me/progress")).json() == {"data": {}}
    k1, k2 = "1|MCQ|01|5", "F1|MCQ|Physics · Paper Final I|3"
    r = await c.post("/api/me/progress", json={"changes": {k1: {"p": "B"}, k2: {"b": True}}})
    assert r.json()["data"] == {k1: {"p": "B"}, k2: {"b": True}}
    r = await c.post("/api/me/progress", json={"changes": {k1: {"b": True}}})          # p left alone
    assert r.json()["data"][k1] == {"p": "B", "b": True}
    r = await c.post("/api/me/progress", json={"changes": {k1: {"p": None}}})          # clear p, keep b
    assert r.json()["data"][k1] == {"b": True}
    r = await c.post("/api/me/progress", json={"changes": {k1: {"b": False}, k2: None}})
    assert r.json()["data"] == {}
    assert (await c.get("/api/me/progress")).json() == {"data": {}}


async def test_progress_validation(signed_in):
    c = signed_in
    for bad in ({"bad key": {"p": "A"}}, {"1|MCQ|01|5": {"p": "Z"}}, {"1|MCQ|01|5": {"x": 1}}):
        assert (await c.post("/api/me/progress", json={"changes": bad})).status_code == 422


async def test_progress_is_per_user(app):
    async def user(email):
        c = AsyncClient(transport=ASGITransport(app=app), base_url="http://test", headers={"X-FR": "1"})
        await c.post("/api/auth/google", json={"id_token": f"good:{email}" + "#" + "-" * 12})
        return c
    a, b = await user("a@example.com"), await user("b@example.com")
    await a.post("/api/me/progress", json={"changes": {"1|MCQ|01|5": {"p": "A"}}})
    assert (await b.get("/api/me/progress")).json() == {"data": {}}
    await a.aclose(); await b.aclose()


async def test_real_keys_pass_validation(signed_in):
    """Every key the site can build from the real question bank must be accepted by the API."""
    from app.schemas import KEY_RE
    c = signed_in
    d = (await c.get("/api/content")).json()
    n = 0
    for st, node in d.items():
        for typ in ("MCQ", "Written"):
            for w, b in node.get(typ, {}).items():
                for q in b["en"]:
                    assert KEY_RE.match(f"{st}|{typ}|{w}|{q['n']}"), (st, typ, w, q["n"])
                    n += 1
    assert n > 3000


async def test_dev_login_off_by_default_and_never_in_production(client, monkeypatch):
    assert (await client.post("/api/auth/dev-login", json={"email": "a@b.co"})).status_code == 404
    monkeypatch.setenv("DEV_LOGIN", "true")
    get_settings.cache_clear()
    r = await client.post("/api/auth/dev-login", json={"email": "dev@example.com"})
    assert r.status_code == 200
    monkeypatch.setenv("ENVIRONMENT", "production")
    get_settings.cache_clear()
    assert (await client.post("/api/auth/dev-login", json={"email": "dev@example.com"})).status_code == 404
    get_settings.cache_clear()


async def test_production_requires_session_secret(monkeypatch):
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("SESSION_SECRET", "short")
    get_settings.cache_clear()
    from app.main import create_app
    with pytest.raises(RuntimeError):
        create_app()
    get_settings.cache_clear()
