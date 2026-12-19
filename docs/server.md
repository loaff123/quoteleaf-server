# Running the authenticated service

The browser sandbox works on its own. To exercise ownership checks, saved revisions and the server-generated customer payload, use the local merchant page with a disposable account. Only the static sandbox is intended for GitHub Pages.

## Local setup

Run from the repository root on Linux or macOS. The verification environment used CPython 3.12.14 and its bundled SQLite 3.53.1. The schema uses strict tables and JSON validation, so choose SQLite 3.38 or later with JSON enabled.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m pip check
python -m pytest -q -s
export QUOTELEAF_DB="$PWD/quoteleaf.sqlite3"
python -m server.db migrate
QUOTELEAF_HTTP=1 python -m uvicorn server.app:app --host 127.0.0.1 --port 8765
```

Open [the local merchant page](http://127.0.0.1:8765/app/merchant.html). Create a username with 3–64 lowercase letters, digits, periods, underscores or hyphens. Use a fresh password of 12–128 characters. No account is seeded. The OpenAPI schema is at `/openapi.json`.

Keep `QUOTELEAF_HTTP=1` confined to loopback development. It permits the browser to send a development cookie over HTTP. With that variable unset, access via HTTPS and preserve the external scheme and host when using a trusted proxy.

## HTTP contract

All paths below start with `/api`. Send JSON and `X-Quoteleaf: 1` on writes. Keep the returned cookie in the browser. The only public API actions are registration and login.

| Method and path | Body or query | Successful result |
| --- | --- | --- |
| POST /register | `{username,password}` | 201, username and new session |
| POST /login | `{username,password}` | 200, username and new session |
| GET /me | | Current username |
| POST /logout | Empty | 204, revoked session and expired cookie |
| GET /quotes | | Own summaries with id, revision, number, business, client and total |
| POST /quotes | Quote | 201, merchant record at revision 1 |
| GET /quotes/{id} | | Current merchant record |
| PUT /quotes/{id} | `{expected_revision,quote}` | Next merchant record |
| GET /quotes/{id}/revisions | | Merchant records in revision order |
| POST /quotes/{id}/restore | `{expected_revision,revision}` | New record copied from the requested revision |
| GET /quotes/{id}/customer | Optional `?revision=1` | Owner's preview containing only customer fields |

A quote follows the [v1 CLI input](https://github.com/loaff123/quoteleaf/blob/2435410bd59c4b70f687e22f2383afeb1432e3da/examples/garden.json) plus optional `internal_notes`. Use decimal **strings** for quantity, rates, costs, discount and tax. Each accepts at most two decimal places. Client-supplied owners, totals and extra fields fail validation. The record contains `id`, `revision`, `quote` and `amounts`. The server computes amounts in integer cents from the stored input on every read. Fractional cents round half up independently for each price, each cost, the discount and finally the tax on discounted net sales. Margin is a ratio or `null` at zero net sales.

The customer payload contains just `quote` and `amounts`. The customer schema in [models.py](../server/models.py) projects public header fields, item labels, quantities, selling rates, units and selling amounts. Public notes are visible. Keep private information out of customer-facing text. Costs, internal notes, gross profit and margin have no corresponding fields in the customer response. This route requires the owning session. It does not create a sharing link.

A missing or expired session returns 401. Requests failing the origin or custom-header check return 403. Foreign and missing quote IDs both return 404. On 409, reload and compare the newer record before resubmitting. Invalid inputs return 422 without echoing submitted values.

## Storage and sessions

- [Starlette authentication](https://www.starlette.io/authentication/) resolves the signed-in user from a revocable session. [pwdlib with Argon2id](https://fastapi.tiangolo.com/tutorial/security/oauth2-jwt/) verifies passwords. A fresh 32-byte random token is issued on sign-in. SQLite holds its SHA-256 digest. Sessions expire after eight hours or on logout. The default `__Host-session` cookie has Secure, HttpOnly, SameSite=Strict and path `/`.
- Requests use the same origin. The application rejects foreign browser write origins and requires [a custom header](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html#employing-custom-request-headers-for-ajaxapi) without enabling cross-origin requests. Responses carry `Cache-Control: no-store`.
- Startup repeats the migration check automatically. Numbered files in [server/migrations](../server/migrations/) and SQLite's `user_version` advance in one transaction. Each user owns many quotes. Each quote references its current immutable revision, and every revision references its quote.
- An edit or restore checks owner, quote ID and expected revision in a single conditional update. The head change and new snapshot commit together. A deferred foreign key prevents a dangling head, and triggers reject overwrites, deletion and revision gaps. Restore appends a copy. Existing revisions remain intact.
- The default file is `quoteleaf.sqlite3` in the launch directory. Use a private directory outside the static folder. Keep the database and snapshots out of version control. This local example has open registration, a single SQLite writer and unpaginated history. Before an internet deployment, add operational controls including rate limiting, request-size limits, TLS, encrypted storage and backup retention.

## Recovery rehearsal

With the environment active, use three distinct paths. The backup can run while the original server is up. A snapshot includes password hashes, session digests and business data. Protect it like the original database.

```sh
export QUOTELEAF_DB="$PWD/quoteleaf.sqlite3"
python -m server.db backup "$PWD/example-backup.sqlite3"
export QUOTELEAF_DB="$PWD/recovered.sqlite3"
python -m server.db restore "$PWD/example-backup.sqlite3"
python -m server.db migrate
QUOTELEAF_HTTP=1 python -m uvicorn server.app:app --host 127.0.0.1 --port 8766
```

The commands refuse existing destinations, run SQLite integrity and foreign-key checks, and clear sessions from the restored database. Sign in again and compare the quote and history against the snapshot. The automated rehearsal uses disposable paths and real Uvicorn processes.

```sh
python -m pytest -q -s tests/test_storage.py
```

## Verification

See [backend verification](backend-evidence.md) for redacted results, fixes and commands to rerun the HTTP tests and [calculator comparison](../tests/parity.py). For optional comparisons against the original CLI, use a trusted checkout outside this project's ES module package. We verified that a nested checkout can incorrectly load the original CommonJS module as an ES module. The separate checkout avoids this.
