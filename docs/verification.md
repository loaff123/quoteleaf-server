# Browser and release checks

## Reproducible build

Run `pnpm install --frozen-lockfile` and `pnpm build`. The build bundles only the offline entry point. Its output consists of `index.html`, `styles.css`, `sandbox.js`, three artworks, two fonts, two font licenses and `.nojekyll`. Two consecutive builds produced identical SHA-256 digests for all 11 files. Only `dist/` belongs on the root of the dedicated `gh-pages` branch. The branch contains no merchant entry point, authentication client, API, database, test data files or dependency cache. Serve that branch at `/` in the repository’s Pages settings.

```sh
pnpm build
pnpm test:ui --screenshots
node scripts/merchant-test.mjs
.venv/bin/python scripts/check_pdf.py
```

`pnpm test:ui` uses an ephemeral HTTP server at `/quoteleaf-server/` and writes to ignored `artifacts/`. The screenshots flag replaces the documentation captures. After publishing, `pnpm test:ui --live` exercises the public URL and source link in new signed-out contexts. The command never publishes or changes repository settings.

## Measured results in the cloud

- Chromium 156.0.8078.79 rendered both 1440×900 and 390×844 in fresh contexts. All expected script, style, font and image responses loaded on the local project path. No console or page errors remained. Initial and raised customer markup matched exactly, including every displayed price. The tests exercised four hours, fractional hours, language switching, reset, keyboard input, reduced motion controls, field diffs, restore, an invalid quantity and a full discount.
- The real merchant UI created a disposable account and two quotes, saved private notes and a changed cost, rejected a second tab’s stale edit, refreshed and restored an earlier quote as revision 3. Both tabs signed out. A new mobile login could list the saved quotes.
- The customer dialog and direct sandbox printout, plus an authenticated customer dialog fetched from the server, each produced one A4 PDF. All contained the customer, quote number, A$255 hedge line, A$68.88 tax and A$757.63 total. Text and document properties passed the private marker scan. The only metadata keys were Title, Creator, Producer, CreationDate and ModDate. The scan also rejected form fields, attachments and unexpected XMP. Visual inspection showed a legible four-row page. No physical printer or production TLS installation was tested.

## Failures and fixes

- The initial GitHub integration could read the original project but returned 403 on repository creation. The named public repository subsequently became available empty with write access. Its owner, visibility, remote and permission were checked again before publication.
- The first server registration returned 500 due to the middleware constructor. See [the fix and redacted evidence](backend-evidence.md).
- The static test server initially assumed an entry script was always present. An interactive import failed, so the launcher now checks the argument before resolving a path.
- The two-tab browser test originally stalled reading a rejected response body. It now checks the 409 status and visible conflict message, and explicitly foregrounds the next tab. The first small-screen pass predated responsive styles. The completed layout and rerun passed.
- Moving straight from a quantity input to a revision lost a click during a redraw. The timeline now commits before selecting the requested revision. Both a mouse and a touch regression test pass. Invalid input survives language changes. A missing variable during the animation change briefly broke initial render. The corrected build passed both viewports.

Results apply to Chromium emulation, the fictional fixture and SQLite. The Cloud browser control for an existing signed-in desktop session failed to start. The reproducible checks use independent headless Chromium contexts. Screenshots in this repository were generated from the local static build.
