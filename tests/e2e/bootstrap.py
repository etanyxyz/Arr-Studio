#!/usr/bin/env python3
"""Bootstrap a fresh Home Assistant instance for CI e2e tests.

Steps (idempotent-ish; safe to re-run on an already-bootstrapped instance):
1. Wait for HA to accept HTTP.
2. Create the first user via the onboarding API (skipped if onboarding is done).
3. Seed .storage/onboarding so the instance is treated as onboarded, then
   restart the container (skipped if the user step is already done).
4. Exchange a login flow for an access token.
5. Create Sonarr + Radarr entries via the config entries API against the
   mock Arr servers.
6. Print a summary; exit non-zero on any failure.

Usage:
    python tests/e2e/bootstrap.py --container ha --ha-url http://127.0.0.1:8123 \
        --sonarr-url http://127.0.0.1:18081 --radarr-url http://127.0.0.1:18082
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
import urllib.error
import urllib.request
from urllib.parse import urlencode

ONBOARDING_SEED = (
    '{"version": 4, "minor_version": 1, "key": "onboarding", '
    '"data": {"done": ["user", "core_config", "analytics", "integration"]}}'
)


class BootstrapError(Exception):
    pass


def get_json(url: str, token: str | None = None, timeout: int = 30):
    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read())


def post_json(url: str, payload, token: str | None = None,
              form: bool = False, timeout: int = 30):
    if form:
        body = urlencode(payload).encode("utf-8")
        headers = {"Content-Type": "application/x-www-form-urlencoded"}
    else:
        body = json.dumps(payload).encode("utf-8")
        headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, data=body, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read())
    except urllib.error.HTTPError as err:
        raise BootstrapError(f"POST {url} failed: HTTP {err.code} {err.read().decode()[:300]}")


def request_any(url: str, data: dict | None, headers: dict, method: str = "GET",
                timeout: int = 60):
    body = json.dumps(data).encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as err:
        return err.code, err.read()


def wait_for_ha(base_url: str, timeout: float = 300.0) -> None:
    deadline = time.time() + timeout
    last_error: Exception | None = None
    while time.time() < deadline:
        try:
            status, _ = request_any(base_url, None, {}, timeout=5)
            if status < 500:
                return
        except Exception as err:  # connection refused etc.
            last_error = err
        time.sleep(2)
    raise BootstrapError(f"Home Assistant did not become ready in {timeout}s: {last_error}")


def wait_for_ha_after_restart(base_url: str, timeout: float = 300.0) -> None:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            status, _ = request_any(base_url, None, {}, timeout=5)
            if status == 200:
                return
        except Exception:
            pass
        time.sleep(2)
    raise BootstrapError("Home Assistant did not return HTTP 200 after restart")


def seed_onboarding(container: str, base_url: str) -> None:
    """Write the onboarding storage file, then restart the container."""
    subprocess.run(
        ["docker", "exec", "-i", container, "bash", "-c",
         "cat > /config/.storage/onboarding"],
        input=ONBOARDING_SEED,
        text=True,
        check=True,
    )
    subprocess.run(["docker", "restart", container], check=True)


def login_token(base_url: str, username: str, password: str, client_id: str) -> str:
    """Log in via /auth/login_flow and exchange the auth code for a token."""
    flow = post_json(f"{base_url}/auth/login_flow", {
        "handler": ["homeassistant", None],
        "client_id": client_id,
        "redirect_uri": base_url + "/",
    })
    flow_id = flow.get("flow_id")
    if not flow_id:
        raise BootstrapError(f"login_flow did not return a flow_id: {flow}")
    result = post_json(f"{base_url}/auth/login_flow/{flow_id}", {
        "client_id": client_id,
        "username": username,
        "password": password,
    })
    auth_code = result.get("result")
    if not auth_code:
        raise BootstrapError(f"login_flow did not return an auth code: {result}")
    token_response = None
    for attempt in range(5):
        try:
            token_response = post_json(
                f"{base_url}/auth/token",
                {
                    "grant_type": "authorization_code",
                    "client_id": client_id,
                    "code": auth_code,
                    "redirect_uri": base_url + "/",
                },
                form=True,
            )
            break
        except BootstrapError:
            time.sleep(1)
    if token_response is None or "access_token" not in token_response:
        raise BootstrapError("auth code exchange failed")
    return token_response["access_token"]


def _entry_create(base_url: str, token: str, kind: str, url: str, api_key: str) -> dict:
    flow = post_json(f"{base_url}/api/config/config_entries/flow",
                     {"handler": "arr_studio"}, token=token)
    flow_id = flow.get("flow_id")
    if not flow_id:
        raise BootstrapError(f"flow create failed for {kind}: {flow}")
    result = post_json(f"{base_url}/api/config/config_entries/flow/{flow_id}",
                       {"kind": kind, "url": url, "api_key": api_key, "verify_ssl": False},
                       token=token)
    if result.get("type") != "create_entry":
        raise BootstrapError(f"flow {flow_id} for {kind} did not create an entry: {result}")
    return result


def main() -> int:
    parser = argparse.ArgumentParser(description="Bootstrap HA for CI e2e tests")
    parser.add_argument("--ha-url", default="http://127.0.0.1:8123")
    parser.add_argument("--container", default="ha",
                       help="Name of the HA container (used to seed onboarding)")
    parser.add_argument("--client-id", default=None,
                       help="Client id for the auth flow (default: <ha-url>/)")
    parser.add_argument("--user", default="ciuser")
    parser.add_argument("--password", default="CiTestPass123!")
    parser.add_argument("--sonarr-url", required=True)
    parser.add_argument("--radarr-url", required=True)
    parser.add_argument("--api-key", default="ci-api-key")
    parser.add_argument("--skip-onboarding", action="store_true",
                        help="Do not run the onboarding bootstrap (already onboarded)")
    args = parser.parse_args()

    base_url = args.ha_url.rstrip("/")
    client_id = args.client_id or base_url + "/"

    print(f"[bootstrap] waiting for Home Assistant at {base_url}")
    wait_for_ha(base_url)

    if not args.skip_onboarding:
        print("[bootstrap] attempting onboarding user creation")
        status, body = request_any(
            f"{base_url}/api/onboarding/users",
            {"name": "CI Test", "username": args.user, "password": args.password,
             "client_id": client_id, "language": "en-GB"},
            {"Content-Type": "application/json"},
            method="POST",
        )
        if status == 200:
            print("[bootstrap] user created; seeding onboarding state")
            seed_onboarding(args.container, base_url)
            print("[bootstrap] restarting container...")
            wait_for_ha_after_restart(base_url)
        elif status == 403:
            print("[bootstrap] onboarding already done; skipping seed")
        else:
            raise BootstrapError(f"onboarding user creation failed: HTTP {status} {body.decode()[:300]}")

    print("[bootstrap] logging in")
    token = login_token(base_url, args.user, args.password, client_id)

    print("[bootstrap] creating Sonarr entry")
    _entry_create(base_url, token, "sonarr", args.sonarr_url, args.api_key)
    print("[bootstrap] creating Radarr entry")
    _entry_create(base_url, token, "radarr", args.radarr_url, args.api_key)

    print("[bootstrap] done")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except BootstrapError as err:
        print(f"[bootstrap] ERROR: {err}", file=sys.stderr)
        sys.exit(1)
    except subprocess.CalledProcessError as err:
        print(f"[bootstrap] ERROR: docker subprocess failed: {err}", file=sys.stderr)
        sys.exit(1)
