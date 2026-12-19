# Backend verification

The cloud run used Python 3.12.14, FastAPI 0.168.3, Uvicorn 0.58.0, SQLite 3.53.1 and Node 24.22.3. The suite passed all **38 tests**. Each HTTP test started an actual Uvicorn process on an OS-assigned loopback port. Pytest provided disposable database directories. Accounts, passwords, customer details and notes were synthetic. The table below omits record IDs, cookies, credentials, note text and machine paths.

Run from the checkout after [installing the backend](server.md).

```sh
.venv/bin/python -m pytest -q -s tests
.venv/bin/python -m tests.parity
```

## Measured HTTP and storage outcomes

| Check | Observed result |
| --- | --- |
| Signed out | List and create both returned 401. Read, history, current customer document, old customer document, edit and restore all returned 401. |
| Business B requested A's quote | All six quote routes returned 404. A reading B's quote also returned 404. Each account listed only its own quote. A's history still contained the original alone. |
| Session lifecycle | Duplicate registration returned 409. Re-login rotated the cookie. Replay of the old cookie, replay after logout, a wrong password and an expired session each returned 401. |
| Request protections | Missing custom header, foreign origin and cross-site fetch each returned 403. A short password received 422 with no password echo. |
| Ownership and recalculation | Submitted owner IDs, totals and extra line amounts triggered 422. The server computed all totals on valid requests. |
| Two simultaneous saves | Two HTTP clients with one session read revision 1. A barrier released both edits together. One received 200 with revision 2 and the other 409. The winning change persisted. |
| Restore | A stale restore returned 409 and a missing source returned 404. Restoring revision 1 from head 2 produced revision 3 with the original data. The previous two records stayed intact. |
| Injected write failure | A temporary SQLite trigger raised `FAIL` after inserting revision 2. The response was 500. Direct SQL and HTTP both showed head 1 and history [1]. Removing the trigger allowed the same edit to create revision 2. |
| Migration and history constraints | Running migrations twice preserved schema version 2. A deliberately incomplete migration rolled back to version 0 with no tables. SQLite rejected direct edits, deletes, skipped revisions, ownership changes and a dangling head. |
| Refresh, restart and recovery | A fresh GET read revision 2. The CLI backed up that database while the server ran. After a third save and process restart, the server returned revisions 1–3. A new database restored from the snapshot returned 401 for the old session, then 200 on fresh login and exactly revisions 1–2. Integrity and foreign-key checks passed. The CLI refused to overwrite existing files. |

The default registration response set a host-only `__Host-session` cookie with `Secure`, `HttpOnly`, `SameSite=Strict` and `Path=/`. The test inspected the header. Subsequent session tests used the explicit development HTTP setting on loopback. The stored password used Argon2id and the session table stored a token digest. This run did not exercise a production TLS deployment or PostgreSQL.

## Customer boundary

[The HTTP tests](../tests/test_api.py) checked exact response keys and scanned the customer body and headers for private markers. The merchant response contained `id`, `revision`, `quote` and `amounts`. Its input included `internal_notes` and per-item `cost`. The merchant calculation included `costs`, `profit`, `margin` and per-line `cost`.

| Customer object | Observed fields |
| --- | --- |
| Root | quote, amounts |
| quote | version, business, tagline, contact, number, issued, valid, client, site, discount, useTax, tax, items, notes |
| quote.items[] | label, unit, qty, rate |
| amounts | lines, subtotal, discount, net, tax, total |
| amounts.lines[] | rate, amount |

The response carried `Cache-Control: no-store`. Changing the private cost and internal note together left the customer response body **byte-identical**. At three hours, customer totals stayed at 75,763 cents and merchant profit moved from 29,175 to 26,175 cents. At four hours with the original cost, the customer total became 84,645 cents and profit became 32,750 cents. Fetching the first revision still returned the original customer document. Public note text is intentionally visible, so internal information belongs in the separate private field.

## Arithmetic comparison

[The comparison script](../tests/parity.py) ran 260 cases across Python Decimal with half-up rounding, the server and the browser calculation module. Cases included the original, four hours, the cost increase, a full discount and 256 seeded variations. All cents, margins and server/browser customer projections matched. One additional unit test checked a 10-cent sale with a 45% discount and 10% tax. The 4.5-cent discount rounded up to 5 cents. Tax on the remaining 5 cents rounded from 0.5 to 1 cent, giving a 6-cent total.

The same 260 cases matched the [original calculator](https://github.com/loaff123/quoteleaf/tree/2435410bd59c4b70f687e22f2383afeb1432e3da), and both original CLI modes matched the sample. To repeat that optional check, point the command at a trusted read-only checkout of that revision. It invokes the checkout's JavaScript directly.

```sh
.venv/bin/python -m tests.parity --reference ../quoteleaf
```

## Failure found during development

The first live run hit HTTP 500 on registration. Starlette received the authentication backend class where it expected an instance. Instantiating the backend fixed registration and the full suite passed on rerun. The separate rollback test deliberately generates HTTP 500 on every run to check atomicity.
