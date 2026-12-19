"""Owner-scoped reads and append-only quote changes."""

import sqlite3
from typing import Annotated

from fastapi import APIRouter, HTTPException, Path, Query

from .auth import User
from .db import connection
from .models import (
    Customer,
    Edit,
    Merchant,
    Quote,
    Restore,
    Summary,
    calculate,
    customer_view,
)

router = APIRouter(prefix="/api/quotes")
QuoteId = Annotated[int, Path(ge=1, le=2**63 - 1)]
SELECT = """
    SELECT q.id, r.revision, r.payload
    FROM quotes q JOIN revisions r ON q.id = r.quote_id
    WHERE q.owner_id = ?
"""


def merchant(row: sqlite3.Row) -> Merchant:
    quote = Quote.model_validate_json(row["payload"])
    return Merchant(
        id=row["id"], revision=row["revision"], quote=quote, amounts=calculate(quote)
    )


def owned(
    db: sqlite3.Connection, owner: int, quote_id: int, revision: int | None = None
) -> sqlite3.Row:
    row = db.execute(
        SELECT + " AND q.id = ? AND r.revision = COALESCE(?, q.revision)",
        (owner, quote_id, revision),
    ).fetchone()
    if row is None:
        raise HTTPException(404, "Quote or revision missing")
    return row


def append(
    db: sqlite3.Connection, quote_id: int, revision: int, quote: Quote
) -> Merchant:
    db.execute(
        "INSERT INTO revisions (quote_id, revision, payload) VALUES (?, ?, ?)",
        (quote_id, revision, quote.model_dump_json()),
    )
    return Merchant(id=quote_id, revision=revision, quote=quote, amounts=calculate(quote))


@router.get("")
def listing(user: User) -> list[Summary]:
    with connection() as db:
        rows = db.execute(
            SELECT + " AND r.revision = q.revision ORDER BY q.id DESC", (user.id,)
        )
        results = []
        for row in rows:
            quote = Quote.model_validate_json(row["payload"])
            results.append(
                Summary(
                    id=row["id"],
                    revision=row["revision"],
                    number=quote.number,
                    business=quote.business,
                    client=quote.client,
                    total=calculate(quote).total,
                )
            )
        return results


@router.post("", status_code=201)
def create(quote: Quote, user: User) -> Merchant:
    with connection(write=True) as db:
        quote_id = db.execute(
            "INSERT INTO quotes (owner_id, revision) VALUES (?, 1) RETURNING id",
            (user.id,),
        ).fetchone()["id"]
        return append(db, quote_id, 1, quote)


@router.get("/{quote_id}")
def current(quote_id: QuoteId, user: User) -> Merchant:
    with connection() as db:
        return merchant(owned(db, user.id, quote_id))


@router.get("/{quote_id}/customer")
def customer(
    quote_id: QuoteId,
    user: User,
    revision: Annotated[int | None, Query(ge=1, le=2**31 - 1)] = None,
) -> Customer:
    with connection() as db:
        row = owned(db, user.id, quote_id, revision)
        return customer_view(Quote.model_validate_json(row["payload"]))


@router.get("/{quote_id}/revisions")
def history(quote_id: QuoteId, user: User) -> list[Merchant]:
    with connection() as db:
        rows = db.execute(
            SELECT + " AND q.id = ? ORDER BY r.revision", (user.id, quote_id)
        )
        records = [merchant(row) for row in rows]
        if not records:
            raise HTTPException(404, "Quote or revision missing")
        return records


def save(owner: int, quote_id: int, change: Edit | Restore) -> Merchant:
    with connection(write=True) as db:
        if isinstance(change, Restore):
            source = owned(db, owner, quote_id, change.revision)
            quote = Quote.model_validate_json(source["payload"])
        else:
            quote = change.quote
        # A competing writer cannot advance the same head twice. The deferred
        # foreign key also prevents a head without the new revision at commit.
        updated = db.execute(
            """UPDATE quotes SET revision = revision + 1
               WHERE id = ? AND owner_id = ? AND revision = ?
               RETURNING revision""",
            (quote_id, owner, change.expected_revision),
        ).fetchone()
        if updated is None:
            owned(db, owner, quote_id)  # Unknown and foreign IDs both return 404.
            raise HTTPException(409, "Quote changed. Reload before saving.")
        return append(db, quote_id, updated["revision"], quote)


@router.put("/{quote_id}")
def edit(quote_id: QuoteId, change: Edit, user: User) -> Merchant:
    return save(user.id, quote_id, change)


@router.post("/{quote_id}/restore")
def restore(quote_id: QuoteId, change: Restore, user: User) -> Merchant:
    return save(user.id, quote_id, change)
