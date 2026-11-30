# Arr Studio Testing

Testing is layered: unit tests for the API client and normalisation, a payload
contract test for the panel API, a per-phase preflight gate, and optional live
smoke checks against real servers.

## Test suite

- `tests/test_api.py` — `ArrClient` URL/argument normalisation, header
  handling, status raising, cover fetching, and validation, with an
  `aiohttp` test server.
- `tests/test_normalize.py` — every pure function in `normalize.py`
  (`cover_path`, `pick_image`, `iso_utc`, `compute_progress`, `parse_timeleft`,
  `parse_datetime`, `normalize_series`, `normalize_movie`, `normalize_queue`,
  `normalize_history`, `normalize_health`, `normalize_disks`,
  `compute_missing`, `merge_counts`, `web_url`, `sort_newest_first`) against
  captured live fixtures in `tests/fixtures/`.
- `tests/test_payload.py` — the overview payload contract from plan §8.14:
  exact key set, `key` of `f"{kind}:{id}"` on every item, merged and sorted
  lists, per-server recent limit, error surfacing, and no credential tokens
  anywhere in the serialized payload.
- `tests/test_services.py` — the `arr_studio.refresh` service handler:
  accepts a single `ServiceCall` (HA's service-call convention), filters by
  `entry_id`, no-ops on unknown ids, and skips entries without runtime data.

Fixtures are captured responses from live instances:

- Sonarr 4.0.20.3014: series, queue, history, status, diskspace
- Radarr 7.0.3.10918: movies, queue, history, status, diskspace

## Running

The development venv (Python 3.12, `homeassistant 2025.1.4`, `pytest`,
`pytest-asyncio`, `ruff`) is created at the repo root:

```bash
.venv/bin/pytest tests -q
.venv/bin/ruff check .
```

`pytest -q` works from a plain venv too, since `pyproject.toml` sets
`pythonpath = ["."]`.

## Preflight

`scripts/preflight.py --phase N` runs the phase gate: required files,
manifest/hacs consistency, forbidden Python and JavaScript patterns,
translations equality, payload key contract (phase 4+), sensor key parity
(phase 3+) and brand PNG checks (phase 5+). Each phase section in
`docs/PLAN.md` names the phase number its checkpoint uses.

## Live smoke (optional)

`scripts/live_smoke.py` exercises a real Sonarr and Radarr with credentials
read from a git-ignored `.env` (copy `.env.example` to `.env` first). It is
not part of the automated checkpoints and never touches the test suite.

```bash
cp .env.example .env    # then fill in URLs and API keys
.venv/bin/python scripts/live_smoke.py
```

## CI end-to-end (Playwright)

A full stack check runs the panel in a real browser: Home Assistant in Docker,
two mock Sonarr/Radarr servers serving the captured fixtures, config entries
created through the config-entries API, then Playwright drives the panel.

- **Mock servers** — `tests/e2e/ci_mock_arr.py` (stdlib only) serves
  `tests/fixtures/{sonarr,radarr}_*.json` over `/api/v3` with the real
  `X-Api-Key` header check, covering `/system/status`, `/health`, `/diskspace`,
  `/queue`, `/history`, `/calendar`, `/movie`, `/series` and the
  `/mediacover/{id}/{variant}.jpg` endpoint (a generated 1x1 white PNG).
- **Bootstrap** — `tests/e2e/bootstrap.py` waits for HA, creates the first user
  via the onboarding API, seeds `.storage/onboarding` (and restarts the
  container) so the instance is treated as onboarded, exchanges a login flow
  for a token, then creates the Sonarr and Radarr entries via
  `/api/config/config_entries/flow`. `--skip-onboarding` skips the onboarding
  seed for an already-onboarded instance.
- **Tests** — `tests/e2e/test_panel.py` (pytest + Playwright) logs in, opens
  `/arr-studio`, and asserts the panel renders (topbar, hero, stats, server
  chips, poster grid, footer), the Activity tab renders with friendly event
  labels, the detail drawer opens and closes on Escape, the refresh button
  fires the service and shows the toast, and zero console errors were logged.
  It reads `HA_URL`, `CI_USER` and `CI_PASSWORD` from the environment.

Running it locally (needs Docker):

```bash
# 1. Start a fresh HA container with the integration mounted in
docker rm -f ha-ci 2>/dev/null || true
mkdir -p /tmp/ci-config/custom_components
cp -r custom_components/arr_studio /tmp/ci-config/custom_components/arr_studio
docker run -d --name ha-ci --add-host host.docker.internal:host-gateway \
  -p 8124:8123 -v /tmp/ci-config:/config ghcr.io/home-assistant/home-assistant:2025.1.4

# 2. Start the mock servers (bound to all interfaces so the container can reach them)
nohup python3 tests/e2e/ci_mock_arr.py --kind sonarr --bind 0.0.0.0 --port 18081 --api-key ci-api-key > /tmp/mock_sonarr.log 2>&1 &
nohup python3 tests/e2e/ci_mock_arr.py --kind radarr --bind 0.0.0.0 --port 18082 --api-key ci-api-key > /tmp/mock_radarr.log 2>&1 &

# 3. Bootstrap (onboard, log in, create both entries)
python3 tests/e2e/bootstrap.py --container ha-ci --ha-url http://127.0.0.1:8124 \
  --sonarr-url http://host.docker.internal:18081 \
  --radarr-url http://host.docker.internal:18082 \
  --api-key ci-api-key

# 4. Run the panel tests (needs Playwright chromium installed:
#    `pip install playwright pytest && python -m playwright install chromium`)
HA_URL=http://127.0.0.1:8124 CI_USER=ciuser CI_PASSWORD=CiTestPass123! \
  python -m pytest tests/e2e/test_panel.py -v
```

## CI

`.github/workflows/validate.yml` runs on every push and pull request:

- `validate` — `ruff check .`, `pytest -q`, `node scripts/check_frontend.mjs`
- `hassfest` — manifest and strings validation
- `hacs` — HACS repository validation via `hacs/action`
- `e2e` — fresh HA Docker container + mock Sonarr/Radarr servers, Playwright
  panel tests (see "CI end-to-end" above)

## Phase checkpoints

Each phase in `docs/PLAN.md` ends with an explicit checkpoint command block
(preflight + pytest +, where applicable, the frontend check or a live curl).
A phase is only committed when its checkpoint passes.
