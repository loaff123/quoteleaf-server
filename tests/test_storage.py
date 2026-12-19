"""Concurrent clients, durable history, fault injection and recovery rehearsal."""

import sqlite3
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from threading import Barrier

import httpx
import pytest

from server import db as storage

QUOTES = "/api/quotes"


@pytest.fixture
def initial(merchant, garden):
    first = merchant.post(QUOTES, json=garden).json()
    return f"{QUOTES}/{first['id']}", first


def test_competing_tabs_and_restore(merchant, initial):
    path, first = initial
    barrier = Barrier(2)

    def save(cost):
        with httpx.Client(
            base_url=merchant.base_url, cookies=merchant.cookies,
            headers={"X-Quoteleaf": "1"}, trust_env=False,
        ) as tab:
            snapshot = tab.get(path).json()
            assert snapshot == first
            snapshot["quote"]["items"][0]["cost"] = cost
            barrier.wait(timeout=5)
            return tab.put(path, json={
                "expected_revision": snapshot["revision"], "quote": snapshot["quote"]
            })

    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = sorted(pool.map(save, ["55", "60"]), key=lambda r: r.status_code)
    assert [r.status_code for r in responses] == [200, 409]
    winner = responses[0].json()
    assert winner["revision"] == 2
    assert winner["amounts"]["profit"] in (26175, 24675)
    history = path + "/revisions"
    restore = path + "/restore"
    stale = merchant.post(restore, json={"expected_revision": 1, "revision": 1})
    assert stale.status_code == 409
    missing = merchant.post(restore, json={"expected_revision": 2, "revision": 999})
    assert missing.status_code == 404
    assert merchant.get(path).json() == winner
    assert merchant.get(history).json() == [first, winner]
    restored = merchant.post(restore, json={"expected_revision": 2, "revision": 1})
    assert restored.status_code == 200
    assert restored.json() == dict(first, revision=3)
    assert merchant.get(history).json() == [first, winner, restored.json()]
    assert merchant.get(path).json() == restored.json()
    print("concurrent edits at r1: 200 and 409, stale restore: 409, restore r1: [1, 2, 3]")


def test_failed_transaction(merchant, initial, db):
    path, first = initial
    with closing(sqlite3.connect(db)) as conn:
        # FAIL leaves the statement's preceding changes intact. Both the new
        # row and the head advance survive unless the transaction rolls back.
        conn.execute("""
            CREATE TRIGGER inject_failure AFTER INSERT ON revisions
            WHEN NEW.revision = 2
            BEGIN
                SELECT RAISE(FAIL, 'test failure after insert');
            END
        """)
        payload = {"expected_revision": 1, "quote": dict(first["quote"], client="Unsaved")}
        response = merchant.put(path, json=payload)
        assert response.status_code == 500
        assert "test failure" not in response.text
        assert conn.execute("SELECT revision FROM quotes").fetchall() == [(1,)]
        assert conn.execute("SELECT revision FROM revisions").fetchall() == [(1,)]
        assert merchant.get(path + "/revisions").json() == [first]
        assert merchant.get(path).json() == first
        conn.execute("DROP TRIGGER inject_failure")
    assert merchant.put(path, json=payload).json()["revision"] == 2
    print("injected failure: 500, head: 1, history: [1], retry: r2")


def test_history_immutable_and_linked(db, initial):
    with storage.connection(db) as conn:
        for sql in [
            "UPDATE revisions SET payload='{}'",
            "DELETE FROM revisions",
            "INSERT INTO revisions SELECT quote_id, 3, payload, created_at FROM revisions",
            "UPDATE quotes SET owner_id=99, revision=2",
            "UPDATE quotes SET revision=2",  # dangling head, checked at commit
        ]:
            with pytest.raises(sqlite3.IntegrityError), conn:
                conn.execute(sql)
        assert conn.execute("SELECT count(*) FROM revisions").fetchone()[0] == 1
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []


def test_migration_failure_rolls_back(monkeypatch, db, tmp_path):
    broken = tmp_path / "broken.sql"
    broken.write_text("CREATE TABLE interrupted(", encoding="utf-8")
    monkeypatch.setattr(storage, "MIGRATIONS", [*storage.MIGRATIONS, broken])
    with pytest.raises(ValueError, match="Incomplete SQL"):
        storage.migrate(db)
    with closing(sqlite3.connect(db)) as conn:
        assert conn.execute("PRAGMA user_version").fetchone() == (0,)
        assert conn.execute("SELECT name FROM sqlite_schema").fetchall() == []


def test_repeatable_migrations(cli, db):
    for _ in range(2):
        cli(db, "migrate")
        with closing(sqlite3.connect(db)) as conn:
            assert conn.execute("PRAGMA user_version").fetchone() == (len(storage.MIGRATIONS),)
            assert conn.execute("PRAGMA integrity_check").fetchone() == ("ok",)


def test_refresh_restart_and_restore(cli, worker, tmp_path, db, credentials, garden):
    snapshot = tmp_path / "snapshot.sqlite3"
    copy = tmp_path / "restored.sqlite3"
    with worker(db) as client:
        assert client.post("/api/register", json=credentials).status_code == 201
        session = client.cookies["session"]
        first = client.post(QUOTES, json=garden).json()
        path = f"{QUOTES}/{first['id']}"
        garden["items"][0]["cost"] = "55"
        second = client.put(path, json={"expected_revision": 1, "quote": garden}).json()
        assert second["revision"] == 2
        assert client.get(path).json() == second
        cli(db, "backup", snapshot)
        assert cli(db, "backup", snapshot, check=False).returncode != 0
        third = client.post(path + "/restore", json={"expected_revision": 2, "revision": 1})
        assert third.json() == dict(first, revision=3)

    with worker(db) as restarted:
        restarted.cookies.set("session", session)
        assert restarted.get(path).json() == third.json()
        assert restarted.get(path + "/revisions").json() == [first, second, third.json()]

    cli(copy, "restore", snapshot)
    assert cli(db, "restore", snapshot, check=False).returncode != 0
    with worker(copy) as recovered:
        recovered.cookies.set("session", session)
        assert recovered.get(path).status_code == 401
        recovered.cookies.clear()
        assert recovered.post("/api/login", json=credentials).status_code == 200
        assert recovered.get(path).json() == second
        assert recovered.get(path + "/revisions").json() == [first, second]
    with closing(sqlite3.connect(copy)) as conn:
        assert conn.execute("PRAGMA integrity_check").fetchone() == ("ok",)
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
    print("refresh: r2, restart: r3, snapshot: r2, restored cookie: 401, fresh login: 200")
