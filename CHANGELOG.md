# Changelog

All notable changes to the Arr Studio integration are documented here.

## [0.2.3] — 2026-12-05

Bug-fix release: all 15 findings of the full-codebase audit (`docs/BUG_REPORT.md`,
issues #1–#15) are fixed, each with regression coverage. Verified with the full
unit suite (131 tests), the frontend runtime checks, and the Playwright e2e
harness against real Home Assistant **2025.6.0** containers with mock Sonarr /
Radarr servers.

### Fixed
- **Sonarr missing count** (#1): `sensor.*_missing` was always 0 — Sonarr series
  have no `hasFile`; a monitored series now contributes its episode deficit
  (`statistics.episodeCount − episodeFileCount`). Radarr behavior unchanged.
- **Poster image caching** (#2): `image.*_latest_poster` re-downloaded the cover
  (up to 1.3 MB) on every request and changed state every poll. Bytes are now
  cached per latest item and `image_last_updated` tracks the item's added date,
  so the dashboard stops re-fetching every 30 s.
- **Sonarr library size** (#3): size/`has_file` now read from the real
  `statistics` block — `size_gb` attribute and drawer Size row work for Sonarr.
- **Per-item download speed** (#4): the Downloads tab speed column was always
  "—" (the Arr API has no `speedbps` field); speeds are now computed per queue
  item from the coordinator's smoothed size-left deltas.
- **Disk usage bar** (#5): the hero disk-meter fill never rendered — `el()`
  silently dropped array children; arrays are now flattened.
- **Shared session safety** (#6): `ArrClient.close()` no longer closes the
  hass-wide shared aiohttp session (which would break every integration).
- **Error mapping** (#7): non-JSON/malformed HTTP 200 responses (proxy error
  pages) now surface as clean Arr errors instead of "Unknown error occurred"
  in the config flow and traceback spam in the coordinator.
- **Panel lifecycle** (#8): the sidebar panel is removed when the last entry
  unloads (HA keeps the entry registered during unload) and restored on reload.
- **ETA parsing** (#9): fractional .NET TimeSpan values (`00:05:12.5000000`)
  no longer drop the ETA; `estimatedCompletionTime` is preferred when future.
- **Panel reconnect** (#10): polling fallback and footer timer are restored
  after the panel element is detached and re-attached.
- **Drawer accessibility** (#11): focus trap and focus restoration use the
  shadow root's `activeElement` — Tab/Shift+Tab wrap correctly and Escape
  returns focus to the opening card.
- **Speed smoothing** (#12): queue items with `downloadId: null` no longer
  collide under one state key.
- **Image content type** (#13): non-image 200 cover responses fall back to the
  placeholder instead of 500-ing HA's image proxy.
- **CI minimum version** (#14): CI now validates the declared minimum HA
  2025.6.0 (was 2025.1.4) for both unit and e2e jobs.
- **History fixtures** (#15): realistic `seriesId`/`movieId` fixtures; activity
  thumbnails/links are exercised in e2e, and `normalize_history` also resolves
  nested series/movie ids.

### Added
- Regression tests for every fix above (unit + `node --test` DOM-builder tests
  + three new Playwright e2e tests: reconnect timers, focus trap, activity
  thumbnails).
- `docs/BUG_REPORT.md` — the full audit report with repros and issue links.

### Changed
- Integration version bump 0.2.2 → 0.2.3 (manifest, `const.py` VERSION, and the
  frontend `?v=` import cache-busters).

## [0.2.2] — 2026-11-30

### Added
- **Live refresh**: the coordinator now fires an `arr_studio_updated` bus event
  after each successful poll; the panel subscribes and debounces reloads instead
  of relying solely on the 30s poll (the 30s poll is kept as a fallback when the
  event subscription is unavailable).
- **CI end-to-end harness** (`tests/e2e/`): mock Sonarr/Radarr servers
  (`ci_mock_arr.py`, stdlib-only) serving the captured fixtures over `/api/v3`
  with the `X-Api-Key` header check and a generated 1x1 white PNG for the
  `/mediacover` endpoint; a bootstrap script (`bootstrap.py`) that onboards a
  fresh Home Assistant container, exchanges a login flow for a token, and
  creates both entries via the config-entries API; and Playwright panel tests
  (`test_panel.py`) asserting the render, Activity tab, drawer open/close, the
  refresh toast and zero console errors.
- An `e2e` job in `.github/workflows/validate.yml` running the harness on every
  push and pull request (fresh HA Docker container + mocks + Playwright).
- `tests/fixtures/radarr_status.json` — the captured Radarr status fixture the
  config-flow validation requires.
- Local e2e run steps documented in `docs/TESTING.md`.

### Changed
- Integration version bump 0.2.1 → 0.2.2 (manifest, `const.py` VERSION, and the
  frontend `?v=` import cache-busters).

### Notes
- The earlier 0.2.x work shipped in the same line without its own tags: v0.2.0
  (mobile-first UI overhaul, theme-aware tokens, drawer keyboard support,
  web links, `arr_studio.refresh` service fix, skeleton loader/toast/footer)
  and v0.2.1 (activity history items open the detail drawer with a lazy-loaded
  poster thumb and an "Open in server" link, friendly event labels). See the
  git log between v0.1.4 and v0.2.2 for the per-commit details.

## [0.2.1] — 2026-11-30

### Added
- Activity history rows resolve seriesId/movieId against the library snapshot,
  reusing the resolved media item's poster and web_url — poster thumbnails and
  "Open in server" links for activity rows instead of nothing.
- Friendly event labels (`grabbed` → "Grabbed", `downloadFolderImported` →
  "Imported", …) via `eventLabel()`; unknown events keep the raw name.

## [0.2.0] — 2026-11-30

### Added
- Mobile-first layout: single horizontal scrollable tab/filter bar (≤720px),
  topbar keeps title/refresh, search on its own full-width row, 44px touch
  targets, 2–3 column poster grid.
- Theme-aware tokens (HA theme CSS variables with dark fallbacks) so the panel
  works in light and dark themes.
- Accessible drawer: ESC/backdrop/scroll lock/focus trap, fanart image, info
  grid (added/size/monitored/quality), "Open in server" deep link to the
  series/movie page.
- New `web_url` from real routes (`/series/<slug>`, `/movie/<slug>`).
- Frontend: skeleton loader, toast, error banner, footer with relative update
  time, NEW badge, debounced search, sort, visibility-aware polling.

### Fixed
- `arr_studio.refresh` service handler now accepts exactly one positional
  argument (the ServiceCall), matching the HA service-call convention.
