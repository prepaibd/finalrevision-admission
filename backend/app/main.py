"""App factory. Routers are mounted under /api (nginx forwards /api/* to this service)."""
import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app import __version__
from app.config import get_settings
from app.db import dispose_engine
from app.errors import CSRF, body as error_body, install_handlers
from app.logging import new_request_id, request_id_var, setup_logging
from app.routers import auth, content, health, me

log = logging.getLogger("finalrevision")


def create_app() -> FastAPI:
    settings = get_settings()
    setup_logging(settings.log_level)
    if settings.is_production and len(settings.session_secret) < 32:
        raise RuntimeError("SESSION_SECRET must be set (32+ characters) in production")

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.content = content.load_content(settings.content_path)
        log.info("started", extra={"fields": {"version": __version__}})
        yield
        await dispose_engine()

    app = FastAPI(title="Final Revision API", version=__version__, lifespan=lifespan,
                  docs_url=None if settings.is_production else "/api/docs",
                  redoc_url=None, openapi_url=None if settings.is_production else "/api/openapi.json")
    install_handlers(app)

    @app.middleware("http")
    async def csrf_guard(request: Request, call_next):
        """State-changing calls must carry X-FR: 1. Same-origin JavaScript can set it; another site's form or
        script cannot (a custom header forces a CORS preflight, which this API never grants)."""
        if request.method not in ("GET", "HEAD", "OPTIONS") and request.url.path.startswith("/api/") \
                and request.headers.get("x-fr") != "1":
            return JSONResponse(error_body(CSRF.code, CSRF.message), status_code=CSRF.status)
        return await call_next(request)

    @app.middleware("http")
    async def request_log(request: Request, call_next):
        rid = request.headers.get("x-request-id") or new_request_id()
        request_id_var.set(rid)
        start = time.perf_counter()
        try:
            response = await call_next(request)
        except Exception:
            log.exception("unhandled error", extra={"fields": {"path": request.url.path}})
            response = JSONResponse(error_body("server_error", "Something went wrong. Please try again."), status_code=500)
        response.headers["X-Request-ID"] = rid
        if request.url.path != "/api/health":                      # the health check fires every few seconds
            log.info("request", extra={"fields": {"method": request.method, "path": request.url.path,
                                                  "status": response.status_code,
                                                  "ms": round((time.perf_counter() - start) * 1000, 1)}})
        return response

    for r in (health.router, auth.router, me.router, content.router):
        app.include_router(r, prefix="/api")
    return app


app = create_app()
