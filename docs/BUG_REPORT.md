# Arr Studio — Code Audit Bug Report

**Date:** 2026-12-05
**Status:** ✅ **ALL 15 FINDINGS FIXED in v0.2.3** — each issue (#1–#15) closed as
completed with a fix commit, regression tests, and sandbox verification (unit
suite 131/131, node DOM tests 4/4, Playwright e2e 7/7 on HA 2025.1.4 **and**
2025.6.0). See `CHANGELOG.md` §0.2.3 for the release notes.
**Scope:** full codebase at `main` (`86b028f`, v0.2.2) — integration Python package, panel frontend, tests/fixtures, CI workflows.
**Method:** manual review of every module, cross-checked against the official Sonarr OpenAPI schema and Home Assistant 2025.1.4 source; each finding reproduced in an isolated sandbox (`ghcr.io/home-assistant/home-assistant:2025.1.4`, `node:22-alpine`). The existing unit suite (98 tests) passes — none of these bugs are caught by it, largely because fixtures mirror the code's assumptions instead of the real Arr API.

**15 confirmed bugs → 15 GitHub issues** (each issue contains root cause, file/line references, a verified reproduction, and a suggested fix).

## Summary

| # | Issue | Severity | Component | Bug |
|---|-------|----------|-----------|-----|
| 1 | [#1](https://github.com/etanyxyz/Arr-Studio/issues/1) | **High** | normalize / coordinator | Sonarr `missing` sensor always 0 — `compute_missing` relies on `hasFile`, which Sonarr series don't have |
| 2 | [#2](https://github.com/etanyxyz/Arr-Studio/issues/2) | **High** | image platform | Latest-poster entity re-fetches the cover on every request and churns state every poll (no caching; posters up to 1.3 MB) |
| 3 | [#3](https://github.com/etanyxyz/Arr-Studio/issues/3) | Medium | normalize | Sonarr library size always 0 (`statistics.sizeOnDisk` ignored); `has_file` always False |
| 4 | [#4](https://github.com/etanyxyz/Arr-Studio/issues/4) | Medium | normalize / panel | Per-item download speed always "—" — reads non-existent `speedbps` queue field |
| 5 | [#5](https://github.com/etanyxyz/Arr-Studio/issues/5) | Medium | frontend | Disk usage bar fill never rendered — `el()` silently drops the array child passed by `renderHero` |
| 6 | [#6](https://github.com/etanyxyz/Arr-Studio/issues/6) | Medium (latent) | api client | `ArrClient.close()` closes HA's **shared** aiohttp session (would break all integrations) |
| 7 | [#7](https://github.com/etanyxyz/Arr-Studio/issues/7) | Medium | api client / config flow | Non-JSON 200 responses escape `ArrError` mapping → "Unknown error" in setup, traceback spam in coordinator |
| 8 | [#8](https://github.com/etanyxyz/Arr-Studio/issues/8) | Medium-low | integration setup | Sidebar panel never removed when the last entry is deleted (unload-time registry check can never be true) |
| 9 | [#9](https://github.com/etanyxyz/Arr-Studio/issues/9) | Medium-low | normalize | ETA dropped for fractional .NET TimeSpan `timeleft` values (`00:05:12.5000000`) |
| 10 | [#10](https://github.com/etanyxyz/Arr-Studio/issues/10) | Low-medium | panel | Polling fallback + footer timer not restored after disconnect/reconnect |
| 11 | [#11](https://github.com/etanyxyz/Arr-Studio/issues/11) | Low-medium (a11y) | panel | Drawer focus trap & focus restoration broken (`document.activeElement` vs shadow root) |
| 12 | [#12](https://github.com/etanyxyz/Arr-Studio/issues/12) | Low | coordinator | Speed-smoothing state collides for queue items with `downloadId: null` |
| 13 | [#13](https://github.com/etanyxyz/Arr-Studio/issues/13) | Low | image platform | Unsanitized upstream Content-Type → image proxy 500 instead of placeholder fallback |
| 14 | [#14](https://github.com/etanyxyz/Arr-Studio/issues/14) | Low | CI | CI pins HA 2025.1.4, below the declared minimum 2025.6.0 (`hacs.json`) |
| 15 | [#15](https://github.com/etanyxyz/Arr-Studio/issues/15) | Low | tests / e2e | History fixtures lack `seriesId`/`movieId` → activity links & thumbnails never exercised in e2e |

## Findings in detail

### 1. Sonarr `missing` count is structurally broken (#1)
`compute_missing()` (`normalize.py:339-354`) counts monitored items only when `item.get("hasFile") is False`. Sonarr's `/api/v3/series` has **no `hasFile`** — file state lives in `statistics.episodeFileCount` / `episodeCount` (confirmed against Sonarr's OpenAPI `SeriesResource`; the project's own `docs/PLAN.md` §4.2 documents this). Result: the missing sensor, the panel's "Missing" pill, and any automations built on them are dead for Sonarr. Radarr works because movies really do have `hasFile`.
**Verified:** realistic series with 0/8 episode files → `compute_missing(...) == 0`.
**Masked by:** `tests/fixtures/sonarr_series.json` fabricates top-level `hasFile`/`sizeOnDisk`; `TestComputeMissing` never tests a monitored item lacking files.

### 2. Poster image entity: zero caching + state churn every poll (#2)
`image.py` overrides `async_image()` without ever using HA's `_cached_image`, so **every** `/api/image_proxy/…` request re-downloads the cover from the Arr server. Additionally `image_last_updated` is tied to `snapshot.updated_at`, which changes every 30 s poll, so the entity state changes every poll and the frontend keeps re-requesting the picture. PLAN §4.4 measured posters at 409 KB–1.3 MB.
**Verified:** 3 requests with an unchanged snapshot → 3 upstream fetches; snapshots differing only in `updated_at` → different `image_last_updated`.

### 3. Sonarr library size / has_file wrong (#3)
`normalize_series()` reads top-level `sizeOnDisk`/`hasFile`; real series nest size in `statistics` and have no `hasFile`. `sensor.*_library`'s `size_gb` attribute is always 0 for Sonarr and the drawer never shows a Size row. Same root cause family as #1; fixture masks it.

### 4. Per-item download speed never populated (#4)
`normalize_queue()` reads `raw.get("speedbps")` — a field that exists in neither Sonarr's nor Radarr's `QueueResource`. The coordinator already computes smoothed per-download speeds internally (`_speed_state`) but only surfaces the server total. The Downloads tab speed column renders "—" forever.

### 5. Disk usage bar fill silently dropped (#5)
`render-hero.js:46-48` passes an **array** of children to `el()`; `dom.js:addChild` only handles strings and `Node`s, so the fill span styled by `.disk-meter .bar > span` is never created. All disk bars look empty; hot/critical coloring invisible.
**Verified with the real modules under Node:** `bar children (fill spans): 0`.

### 6. `close()` closes the shared HA session (#6)
The client's session always comes from `async_get_clientsession()` (hass-wide shared). `close()` closes it unconditionally despite the "when it is ours to close" docstring. On HA 2025.1.4 a closed shared session is never recreated → every integration's HTTP breaks until restart. Currently only tests call it, but the test asserts the dangerous behavior and it's the natural hook for unload cleanup.
**Verified:** real `aiohttp.ClientSession` returned via the helper → `closed is True` after `client.close()`.

### 7. JSON decode errors escape the error taxonomy (#7)
`_get_json` maps transport errors to `ArrConnectionError` but decodes the body outside that guard. `resp.json()` raises `aiohttp.ContentTypeError` for non-JSON 200 responses (proxy error pages, captive portals). Config flow catches only `ArrError`s → generic "Unknown error occurred"; coordinator re-raises raw → "Unexpected error" + traceback each poll.
**Verified** against a local server returning `200 text/plain`.

### 8. Panel never removed on last-entry deletion (#8)
`async_unload_entry` gates `async_remove_panel` on `not hass.config_entries.async_entries(DOMAIN)`. HA deletes the entry from the registry **after** unload returns, so the list always still contains the unloading entry and the condition is never true. The sidebar item survives deletion until restart (PLAN §12.2 expects removal). Fix must also respect reloads (don't remove the panel when the last entry is merely reloading).

### 9. Fractional TimeSpan ETAs dropped (#9)
`parse_timeleft` treats any `.` as a day separator; `00:05:12.5000000` (standard .NET "c" output when fractions are non-zero) parses to `None` → "ETA —". The plan's preferred source, `estimatedCompletionTime`, is never read.
**Verified:** both fractional variants return `None`.

### 10. Timers not restored on re-connect (#10)
`disconnectedCallback` clears the poll/footer timers but keeps `_built = true`; `connectedCallback` only starts timers inside `if (!this._built)`. After re-attach there is no polling fallback — if the bus subscription then fails, the panel never refreshes again — and no footer timer.

### 11. Drawer focus trap broken by shadow DOM (#11)
With focus inside the shadow root, `document.activeElement` is the host element. The trap's comparisons (`=== first`, `=== last`, `drawer.contains(...)`) therefore never match: Shift+Tab always jumps to the last control, forward Tab escapes the drawer, and close restores focus to the host instead of the opening card. Should use `this._shadow.activeElement`.

### 12. `downloadId: null` speed-state collision (#12)
`raw.get("downloadId", raw.get("id"))` doesn't fall back on an explicit null, so all such queue items share the key `"None"` and corrupt each other's smoothing deltas.
**Verified:** two null-downloadId items → `speed_state` keys `['None']`.

### 13. Image entity trusts upstream Content-Type (#13)
`http_views.py` sanitizes cover content types; `image.py` assigns them verbatim. A 200 HTML response makes HA's `valid_image_content_type` raise → image proxy 500, violating the entity's "never raises, falls back to placeholder" contract.

### 14. CI below declared minimum HA version (#14)
`hacs.json` says 2025.6.0 minimum; both CI jobs pin 2025.1.4. The supported floor is never validated.

### 15. History fixtures unrealistic (#15)
Real history records carry `seriesId`/`movieId`; the fixtures omit them (Radarr's even contains bogus `series`/`episode` keys). The activity link/thumbnail feature therefore resolves nothing in e2e and is untested end-to-end.

## Checked and found sound (no issue filed)

- **Security:** API key confined to `api.py`; error messages carry status/path only; diagnostics redact the key; overview payload verified key-free; frontend built with `createElement`/text nodes (no `innerHTML`), forbidden-pattern CI check; cover/overview views require auth; cover variant/id validated (no path traversal).
- `sort_newest_first` tiebreak — initially suspected Z-A ties; **disproven by repro** (Python's `reverse=True` sort is stable, ties stay A-Z).
- `normalize_base_url` / `normalize_api_key`, queue/history/calendar request params, `web_url` routes, auth/reauth flow wiring, options-flow reload listener, binary-sensor offline semantics, stale-error suppression in `payload.py` (`last_exception` handling), `always_update=False` behavior, disk selection, sensor device classes/units.

## Reproduction artifacts

Verification scripts (run in the Agent-Sandbox, not on the host):
`verify_bugs.py` (normalization, close(), panel condition, image caching, tiebreak), `verify_speed.py` (downloadId collision), `verify_json.py` (content-type escape), `verify_hero.mjs` (disk bar fill). Baseline: `pytest -q` → 98 passed inside the HA 2025.1.4 image.
