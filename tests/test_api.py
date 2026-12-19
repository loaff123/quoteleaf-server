"""Drive the real FastAPI routes over loopback. Print only redacted outcomes."""

import hashlib
import json
import secrets
import sqlite3
from contextlib import closing

import httpx

QUOTES = "/api/quotes"


def new_browser(client):
    return httpx.Client(
        base_url=client.base_url, trust_env=False, headers={"X-Quoteleaf": "1"}
    )


def create(client, quote):
    response = client.post(QUOTES, json=quote)
    assert response.status_code == 201
    body = response.json()
    assert body["revision"] == 1
    return f"{QUOTES}/{body['id']}", body


def test_protected_cookie_by_default(worker, db, credentials):
    with worker(db, dev_http=False) as client:
        response = client.post("/api/register", json=credentials)
        assert response.status_code == 201
        attributes = response.headers["set-cookie"].lower().split("; ")
        assert attributes[0].startswith("__host-session=")
        assert {"secure", "httponly", "samesite=strict", "path=/"} <= set(attributes)
        assert not any(attr.startswith("domain=") for attr in attributes)
        assert response.json() == {"username": credentials["username"]}


def test_authentication_and_revocation(merchant, db, credentials):
    assert merchant.get("/api/me").json() == {"username": credentials["username"]}
    with closing(sqlite3.connect(db)) as conn:
        password_hash = conn.execute("SELECT password_hash FROM users").fetchone()[0]
        token_hash = conn.execute("SELECT token_hash FROM sessions").fetchone()[0]
    assert password_hash.startswith("$argon2id$")
    assert credentials["password"] not in password_hash
    original = merchant.cookies["session"]
    assert token_hash == hashlib.sha256(original.encode()).hexdigest()
    with new_browser(merchant) as replay:
        assert replay.post("/api/register", json=credentials).status_code == 409
        assert replay.get(QUOTES).status_code == 401
        replay.cookies.set("session", original)
        assert replay.get(QUOTES).status_code == 200
        assert merchant.post("/api/login", json=credentials).status_code == 200
        rotated = merchant.cookies["session"]
        assert rotated != original
        assert replay.get(QUOTES).status_code == 401
        assert merchant.post("/api/logout").status_code == 204
        assert "session" not in merchant.cookies
        replay.cookies.set("session", rotated)
        assert replay.get(QUOTES).status_code == 401

    wrong = dict(credentials, password=secrets.token_urlsafe(20))
    assert merchant.post("/api/login", json=wrong).status_code == 401
    assert merchant.get("/api/me").status_code == 401
    invalid = dict(credentials, password=secrets.token_hex(4))
    rejected = merchant.post("/api/register", json=invalid)
    assert rejected.status_code == 422
    assert invalid["password"] not in rejected.text
    assert merchant.post("/api/login", json=credentials).status_code == 200
    assert merchant.cookies["session"] != original
    with closing(sqlite3.connect(db)) as conn, conn:
        conn.execute("UPDATE sessions SET expires=1")
    assert merchant.get(QUOTES).status_code == 401


def test_state_changes_require_custom_header(merchant, garden):
    with httpx.Client(
        base_url=merchant.base_url, cookies=merchant.cookies, trust_env=False
    ) as other:
        assert other.get(QUOTES).status_code == 200
        assert other.post(QUOTES, json=garden).status_code == 403
        assert other.post("/api/logout").status_code == 403
    for headers in ({"Origin": "https://elsewhere.example"}, {"Sec-Fetch-Site": "cross-site"}):
        assert merchant.post(QUOTES, json=garden, headers=headers).status_code == 403
    assert merchant.get(QUOTES).json() == []


def test_account_boundary(merchant, garden):
    path, original = create(merchant, garden)
    with new_browser(merchant) as other:
        def attempts():
            return [
                other.get(path),
                other.get(path + "/revisions"),
                other.get(path + "/customer"),
                other.get(path + "/customer?revision=1"),
                other.put(path, json={"expected_revision": 1, "quote": garden}),
                other.post(path + "/restore", json={"expected_revision": 1, "revision": 1}),
            ]

        assert other.get(QUOTES).status_code == 401
        assert other.post(QUOTES, json=garden).status_code == 401
        anonymous = [r.status_code for r in attempts()]
        assert anonymous == [401] * 6
        second = {"username": "blue-gum", "password": secrets.token_urlsafe(24)}
        assert other.post("/api/register", json=second).status_code == 201
        assert other.get(QUOTES).json() == []
        path_b, copy_b = create(other, dict(garden, business="Blue Gum", number="BG-01"))
        assert [q["id"] for q in other.get(QUOTES).json()] == [copy_b["id"]]
        denied = attempts()
        statuses = [response.status_code for response in denied]
        assert statuses == [404] * 6
        for response in denied:
            assert garden["business"] not in response.text
            assert garden["internal_notes"] not in response.text
        assert merchant.get(path_b).status_code == 404
    assert [q["id"] for q in merchant.get(QUOTES).json()] == [original["id"]]
    assert merchant.get(path + "/revisions").json() == [original]
    print("anonymous list/create: 401/401, six quote routes:", anonymous)
    print("B accessing A:", statuses, "A reading B: 404, each list: own quote only")


def test_merchant_and_customer_allowlists(merchant, garden):
    path, private = create(merchant, garden)
    assert set(private) == {"id", "revision", "quote", "amounts"}
    assert private["quote"] == garden
    assert set(private["amounts"]) == {
        "lines", "subtotal", "discount", "net", "tax", "total", "costs", "profit", "margin"
    }
    assert private["amounts"]["profit"] == 29175
    assert set(private["amounts"]["lines"][0]) == {"rate", "amount", "cost"}
    assert set(merchant.get(QUOTES).json()[0]) == {
        "id", "revision", "number", "business", "client", "total"
    }
    response = merchant.get(path + "/customer")
    assert "no-store" in response.headers["cache-control"]
    customer = response.json()
    public_fields = {
        "version", "business", "tagline", "contact", "number", "issued", "valid",
        "client", "site", "discount", "useTax", "tax", "items", "notes"
    }
    assert set(customer) == {"quote", "amounts"}
    assert set(customer["quote"]) == public_fields
    assert len(customer["quote"]["items"]) == len(customer["amounts"]["lines"]) == 4
    for row in customer["quote"]["items"]:
        assert set(row) == {"label", "unit", "qty", "rate"}
    for line in customer["amounts"]["lines"]:
        assert set(line) == {"rate", "amount"}
    assert set(customer["amounts"]) == {"lines", "subtotal", "discount", "net", "tax", "total"}
    assert customer["amounts"]["total"] == 75763
    assert customer["quote"]["notes"] == garden["notes"]
    wire = response.text + json.dumps(dict(response.headers))
    for marker in (
        "INTERNAL-ONLY", "29175", "39700", '"45"', "internal_notes", "margin", "profit", "cost"
    ):
        assert marker not in wire

    # Changing only private fields must leave the entire customer JSON unchanged.
    garden["items"][0]["cost"] = "55"
    garden["internal_notes"] = "Private revision marker"
    edited = merchant.put(path, json={"expected_revision": 1, "quote": garden})
    assert edited.json()["amounts"]["profit"] == 26175
    assert merchant.get(path + "/customer").content == response.content
    garden["items"][0].update(qty="4", cost="45")
    longer = merchant.put(path, json={"expected_revision": 2, "quote": garden})
    assert longer.json()["amounts"]["profit"] == 32750
    assert merchant.get(path + "/customer").json()["amounts"]["total"] == 84645
    assert merchant.get(path + "/customer?revision=1").json() == customer
    assert merchant.get(path + "/customer?revision=999").status_code == 404
    print("customer totals (cents): 75763, 75763, 84645. First two bodies byte-identical.")


def test_cannot_forge_owner_or_amounts(merchant, garden):
    for field, value in [("owner_id", 99), ("total", 1), ("amounts", {"profit": 1})]:
        assert merchant.post(QUOTES, json={**garden, field: value}).status_code == 422
    assert merchant.get(QUOTES).json() == []
    path, record = create(merchant, garden)
    request = {"expected_revision": 1, "quote": garden}
    assert merchant.put(path, json={**request, "owner_id": 99}).status_code == 422
    assert merchant.put(path, json={"quote": garden}).status_code == 422
    assert merchant.put(path, json={**request, "expected_revision": True}).status_code == 422
    garden["items"][0]["amount"] = 2
    assert merchant.put(path, json=request).status_code == 422
    assert merchant.get(path + "/revisions").json() == [record]
