# Changelog

All notable changes to the Arr Studio integration are documented here.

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
