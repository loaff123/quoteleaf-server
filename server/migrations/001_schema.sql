CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL
) STRICT;

CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    expires INTEGER NOT NULL
) STRICT;

CREATE INDEX sessions_expiry ON sessions(expires);

-- The head must point to an actual revision at COMMIT. This allows a
-- conditional head update and its corresponding insert in one transaction.
CREATE TABLE quotes (
    id INTEGER PRIMARY KEY,
    owner_id INTEGER NOT NULL REFERENCES users(id),
    revision INTEGER NOT NULL CHECK (revision > 0),
    FOREIGN KEY (id, revision) REFERENCES revisions(quote_id, revision)
        DEFERRABLE INITIALLY DEFERRED
) STRICT;

CREATE INDEX owner_quotes ON quotes(owner_id, id);

CREATE TABLE revisions (
    quote_id INTEGER NOT NULL REFERENCES quotes(id),
    revision INTEGER NOT NULL,
    payload TEXT NOT NULL CHECK (json_valid(payload)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (quote_id, revision)
) STRICT;
