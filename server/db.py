"""SQLite connection lifetime, transactional migrations and snapshot CLI."""

import argparse
import os
import sqlite3
from collections.abc import Iterator
from contextlib import closing, contextmanager
from pathlib import Path

DATABASE = Path(os.environ.get("QUOTELEAF_DB", "quoteleaf.sqlite3"))
MIGRATIONS = sorted(Path(__file__).with_name("migrations").glob("*.sql"))
APP_ID = 0x514C4546  # QLEF


@contextmanager
def connection(path: Path = DATABASE, *, write: bool = False) -> Iterator[sqlite3.Connection]:
    with closing(sqlite3.connect(path, isolation_level=None)) as db:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        db.execute("PRAGMA recursive_triggers = ON")
        with db:
            if write:
                db.execute("BEGIN IMMEDIATE")
            yield db


def migrate(path: Path = DATABASE) -> None:
    # Create new local databases with owner-only file permissions.
    path.touch(mode=0o600, exist_ok=True)
    with connection(path, write=True) as db:
        app_id = db.execute("PRAGMA application_id").fetchone()[0]
        current = db.execute("PRAGMA user_version").fetchone()[0]
        if app_id != APP_ID and (
            app_id or current or db.execute("SELECT 1 FROM sqlite_schema").fetchone()
        ):
            raise ValueError("Expected an empty or Quoteleaf database")
        if current > len(MIGRATIONS):
            raise ValueError("Database schema is newer than this server")
        db.execute(f"PRAGMA application_id = {APP_ID}")
        for version, migration in enumerate(MIGRATIONS, 1):
            if version <= current:
                continue
            # executescript() would commit before running the script. Consume
            # whole statements so trigger bodies and version changes stay atomic.
            sql = ""
            for line in migration.read_text(encoding="utf-8").splitlines(keepends=True):
                sql += line
                if sqlite3.complete_statement(sql):
                    db.execute(sql)
                    sql = ""
            if sql.strip():
                raise ValueError(f"Incomplete SQL in {migration.name}")
            db.execute(f"PRAGMA user_version = {version}")


def snapshot(source: Path, destination: Path, *, restore: bool = False) -> None:
    """Consistent SQLite snapshot, never replacing an existing file."""
    with closing(sqlite3.connect(source.resolve().as_uri() + "?mode=ro", uri=True)) as src:
        if src.execute("PRAGMA application_id").fetchone()[0] != APP_ID:
            raise ValueError("Expected a Quoteleaf database")
        os.close(os.open(destination, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600))
        try:
            with connection(destination) as copy:
                src.backup(copy)
                if copy.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                    raise ValueError("SQLite integrity check failed")
                if copy.execute("PRAGMA foreign_key_check").fetchone() is not None:
                    raise ValueError("Broken references in snapshot")
                if restore:
                    # Never resurrect a cookie that was valid when backed up.
                    copy.execute("DELETE FROM sessions")
        except BaseException:
            destination.unlink(missing_ok=True)
            raise


def main() -> None:
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="action", required=True)
    commands.add_parser("migrate")
    commands.add_parser("backup").add_argument("destination", type=Path)
    commands.add_parser("restore").add_argument("source", type=Path)
    args = cli.parse_args()
    if args.action == "migrate":
        migrate()
    elif args.action == "backup":
        snapshot(DATABASE, args.destination)
    else:
        snapshot(args.source, DATABASE, restore=True)


if __name__ == "__main__":
    main()
