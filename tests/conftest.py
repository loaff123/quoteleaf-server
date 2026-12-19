"""Run an unmodified Uvicorn worker with a fresh, disposable database."""

import os
import re
import secrets
import subprocess
import sys
import time
from contextlib import contextmanager
from pathlib import Path

import httpx
import pytest


@pytest.fixture
def garden():
    """Synthetic record using the original CLI's four numeric triples."""
    rows = [
        ("Hedge trimming", "hr", "3", "85", "45"),
        ("Garden bed preparation", "hr", "2.5", "78", "42"),
        ("Eucalyptus mulch", "m³", "1.5", "120", "68"),
        ("Green waste removal", "load", "1", "95", "55"),
    ]
    fields = ["label", "unit", "qty", "rate", "cost"]
    return {
        "version": 1,
        "business": "Fern & Field",
        "tagline": "Garden maintenance",
        "contact": "quotes@example.test",
        "number": "FF-024",
        "issued": "2027-02-16",
        "valid": "2027-03-02",
        "client": "Alex Morgan",
        "site": "Example courtyard",
        "discount": "5",
        "useTax": True,
        "tax": "10",
        "items": [dict(zip(fields, row, strict=True)) for row in rows],
        "notes": "Sweep the courtyard after the job.",
        "internal_notes": "INTERNAL-ONLY-7D3: allow for overtime.",
    }


ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture
def worker(tmp_path):
    @contextmanager
    def start(database, *, dev_http=True):
        env = dict(os.environ, QUOTELEAF_DB=str(database))
        if dev_http:
            env["QUOTELEAF_HTTP"] = "1"
        else:
            env.pop("QUOTELEAF_HTTP", None)
        # Let the OS allocate a free port. Uvicorn announces it after startup.
        log = tmp_path / "uvicorn.log"
        command = [
            sys.executable, "-m", "uvicorn", "server.app:app",
            "--host", "127.0.0.1", "--port", "0", "--no-access-log",
        ]
        with log.open("wb") as output:
            process = subprocess.Popen(
                command, cwd=ROOT, env=env, stdout=output, stderr=subprocess.STDOUT
            )
            try:
                deadline = time.monotonic() + 20
                while process.poll() is None and time.monotonic() < deadline:
                    message = log.read_text(errors="replace")
                    url = re.search(r"Uvicorn running on (http://127\.0\.0\.1:\d+)", message)
                    if url:
                        with httpx.Client(
                            base_url=url[1], trust_env=False, headers={"X-Quoteleaf": "1"}
                        ) as client:
                            yield client
                        return
                    time.sleep(0.04)
                pytest.fail(log.read_text(errors="replace") or "Uvicorn did not start")
            finally:
                if process.poll() is None:
                    process.terminate()
                    try:
                        process.wait(timeout=5)
                    except subprocess.TimeoutExpired:
                        process.kill()
                        process.wait()

    return start


@pytest.fixture
def db(tmp_path):
    return tmp_path / "original.sqlite3"


@pytest.fixture
def cli():
    def run(database, *args, check=True):
        return subprocess.run(
            [sys.executable, "-m", "server.db", *args],
            cwd=ROOT,
            env=dict(os.environ, QUOTELEAF_DB=str(database)),
            capture_output=True,
            check=check,
            text=True,
        )

    return run


@pytest.fixture
def credentials():
    return {"username": "fern-and-field", "password": secrets.token_urlsafe(24)}


@pytest.fixture
def merchant(worker, db, credentials):
    with worker(db) as client:
        assert client.post("/api/register", json=credentials).status_code == 201
        yield client
