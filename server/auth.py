"""Starlette authentication with revocable, opaque cookie sessions."""

import hashlib
import os
import secrets
import sqlite3
import time
from dataclasses import dataclass
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pwdlib import PasswordHash
from pydantic import Field, SecretStr
from starlette.authentication import AuthCredentials, AuthenticationBackend, BaseUser
from starlette.concurrency import run_in_threadpool
from starlette.requests import HTTPConnection

from .db import connection
from .models import Schema

router = APIRouter(prefix="/api")
SECURE = os.environ.get("QUOTELEAF_HTTP") != "1"
COOKIE = "__Host-session" if SECURE else "session"
LIFETIME = 8 * 60 * 60
passwords = PasswordHash.recommended()
dummy_hash = passwords.hash(secrets.token_urlsafe(32))


class Account(Schema):
    username: str = Field(pattern=r"^[a-z0-9_.-]{3,64}$")


class Credentials(Account):
    password: SecretStr = Field(min_length=12, max_length=128)


@dataclass(frozen=True)
class Principal(BaseUser):
    id: int
    username: str

    @property
    def is_authenticated(self) -> bool:
        return True

    @property
    def identity(self) -> str:
        return str(self.id)

    @property
    def display_name(self) -> str:
        return self.username


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def lookup(token: str) -> Principal | None:
    with connection() as db:
        row = db.execute(
            """SELECT users.id, users.username FROM sessions
               JOIN users ON users.id = sessions.user_id
               WHERE token_hash = ? AND expires > ?""",
            (digest(token), int(time.time())),
        ).fetchone()
        return Principal(*row) if row else None


class SessionBackend(AuthenticationBackend):
    async def authenticate(self, conn: HTTPConnection):
        token = conn.cookies.get(COOKIE)
        if token and conn.url.path.startswith("/api/"):
            user = await run_in_threadpool(lookup, token)
            if user:
                return AuthCredentials(["authenticated"]), user
        return None


def authenticated(request: Request) -> Principal:
    if not request.user.is_authenticated:
        raise HTTPException(401, "Sign in required")
    return request.user


User = Annotated[Principal, Depends(authenticated)]


def issue(
    db: sqlite3.Connection, user_id: int, request: Request, response: Response
) -> None:
    # Rotate any existing session in this browser, leaving other logins intact.
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    db.execute(
        "DELETE FROM sessions WHERE token_hash = ? OR expires <= ?",
        (digest(request.cookies.get(COOKIE, "")), now),
    )
    db.execute(
        "INSERT INTO sessions (token_hash, user_id, expires) VALUES (?, ?, ?)",
        (digest(token), user_id, now + LIFETIME),
    )
    response.set_cookie(
        COOKIE, token, max_age=LIFETIME, httponly=True, secure=SECURE, samesite="strict"
    )


@router.post("/register", status_code=201)
def register(data: Credentials, request: Request, response: Response) -> Account:
    hashed = passwords.hash(data.password.get_secret_value())
    with connection(write=True) as db:
        result = db.execute(
            """INSERT INTO users (username, password_hash) VALUES (?, ?)
               ON CONFLICT(username) DO NOTHING RETURNING id""",
            (data.username, hashed),
        ).fetchone()
        if result is None:
            raise HTTPException(409, "Username unavailable")
        issue(db, result["id"], request, response)
    return Account(username=data.username)


@router.post("/login")
def login(data: Credentials, request: Request, response: Response) -> Account:
    with connection() as db:
        row = db.execute(
            "SELECT id, password_hash FROM users WHERE username = ?", (data.username,)
        ).fetchone()
    # Run the verifier even when the username is unknown.
    ok = passwords.verify(
        data.password.get_secret_value(), row["password_hash"] if row else dummy_hash
    )
    if not ok or row is None:
        raise HTTPException(401, "Invalid credentials")
    with connection(write=True) as db:
        issue(db, row["id"], request, response)
    return Account(username=data.username)


@router.get("/me")
def me(user: User) -> Account:
    return Account(username=user.username)


@router.post("/logout", status_code=204)
def logout(user: User, request: Request, response: Response) -> None:
    with connection(write=True) as db:
        db.execute(
            "DELETE FROM sessions WHERE token_hash = ? AND user_id = ?",
            (digest(request.cookies[COOKIE]), user.id),
        )
    response.delete_cookie(COOKIE, httponly=True, secure=SECURE, samesite="strict")
