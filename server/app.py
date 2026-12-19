"""Run with python -m uvicorn server.app:app from the project root."""

import sqlite3
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.authentication import AuthenticationMiddleware

from . import auth, db, quotes


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.migrate()
    yield


# Keep the JSON schema available without loading third-party documentation
# scripts on the same origin as authenticated sessions.
app = FastAPI(title="Quoteleaf", lifespan=lifespan, docs_url=None, redoc_url=None)
app.add_middleware(AuthenticationMiddleware, backend=auth.SessionBackend())
app.include_router(auth.router)
app.include_router(quotes.router)


@app.exception_handler(RequestValidationError)
async def invalid(_: Request, exc: RequestValidationError):
    # FastAPI's default validation body can echo passwords and submitted fields.
    return JSONResponse({"detail": "Invalid input"}, status_code=422)


@app.exception_handler(sqlite3.Error)
async def database_error(_: Request, exc: sqlite3.Error):
    return JSONResponse({"detail": "Database request failed"}, status_code=500)


@app.middleware("http")
async def protect(request: Request, call_next):
    # No CORS middleware. A cross-origin form cannot send the custom header
    # and browsers cannot pass the required preflight from a different origin.
    origin = request.headers.get("origin")
    if request.method not in {"GET", "HEAD", "OPTIONS"} and (
        request.headers.get("x-quoteleaf") != "1"
        or request.headers.get("sec-fetch-site", "same-origin") != "same-origin"
        or (origin is not None and origin != str(request.base_url).rstrip("/"))
    ):
        response = JSONResponse({"detail": "Invalid request origin or header"}, 403)
    else:
        response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Content-Security-Policy"] = (
        "script-src 'self'; connect-src 'self'; object-src 'none'; "
        "frame-ancestors 'self'; base-uri 'self'; form-action 'self'"
    )
    return response


@app.get("/", include_in_schema=False)
def home():
    return RedirectResponse("/app/merchant.html")


web = Path(__file__).resolve().parents[1] / "web"
app.mount("/app", StaticFiles(directory=web, html=True))
