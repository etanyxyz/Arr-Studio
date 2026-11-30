#!/usr/bin/env python3
"""Mock Sonarr/Radarr server for CI e2e tests (tests/e2e only; not shipped).

Serves static fixtures from tests/fixtures/ over HTTP with the X-Api-Key
header check, mimicking the real Arr API surface that the integration uses.
"""

from __future__ import annotations

import argparse
import json
import struct
import zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

API_PREFIX = "/api/v3"
IMAGE_MEDIA_TYPE = "image/png"


def _png_bytes() -> bytes:
    """Return a 1x1 white PNG (generated at import time)."""

    def chunk(tag: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    sig = b"\x89PNG\r\n\x1a\n"
    ihdr = chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0))
    # 1 scanline: filter byte 0 + 3 bytes white
    iend = chunk(b"IEND", b"")
    return sig + ihdr + chunk(b"IDAT", zlib.compress(b"\x00\xff\xff\xff")) + iend


class MockArrHandler(BaseHTTPRequestHandler):
    kind = "sonarr"
    api_key = "ci-api-key"
    def log_message(self, *args):  # silence default logging
        pass

    fixtures_dir = Path(__file__).resolve().parent.parent / "fixtures"

    def _load_json(self, name: str):
        path = type(self).fixtures_dir / name
        if not path.exists():
            return []
        with path.open("rb") as fh:
            return json.load(fh)

    def _send_json(self, body, status: int = 200):
        data = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _send_image(self, data: bytes):
        self.send_response(200)
        self.send_header("Content-Type", IMAGE_MEDIA_TYPE)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):  # noqa: N802
        kind = self.kind
        path = urlsplit(self.path).path
        if not path.startswith(API_PREFIX):
            self.send_error(404)
            return
        sub = path[len(API_PREFIX):].rstrip("/") or "/"

        if self.headers.get("X-Api-Key") != self.api_key:
            self.send_error(401)
            return

        # Cover endpoint: /mediacover/{id}/{variant}.jpg
        cover_parts = [part for part in sub.split("/") if part]
        if len(cover_parts) == 3 and cover_parts[0] == "mediacover" and cover_parts[1].isdigit():
            variant = cover_parts[2].removesuffix(".jpg")
            if variant not in ("poster", "fanart", "banner"):
                self.send_error(400)
                return
            self._send_image(_png_bytes())
            return

        if sub == "/system/status":
            body = self._load_json(f"{kind}_status.json")
            if not isinstance(body, dict):
                self.send_error(404)
                return
            self._send_json(body)
            return
        if sub == "/health":
            self._send_json(self._load_json(f"{kind}_health.json"))
            return
        if sub == "/diskspace":
            self._send_json(self._load_json(f"{kind}_diskspace.json"))
            return
        if sub == "/queue":
            self._send_json(self._load_json(f"{kind}_queue.json"))
            return
        if sub == "/history":
            self._send_json(self._load_json(f"{kind}_history.json"))
            return
        if sub == "/calendar":
            self._send_json(self._load_json(f"{kind}_calendar.json"))
            return
        if sub in ("/movie", "/series"):
            fixture = f"{kind}_movie.json" if kind == "radarr" else f"{kind}_series.json"
            self._send_json(self._load_json(fixture))
            return

        self.send_error(404)


def main():
    parser = argparse.ArgumentParser(description="Mock Sonarr/Radarr server")
    parser.add_argument("--kind", choices=("sonarr", "radarr"), required=True)
    parser.add_argument("--port", type=int, required=True)
    parser.add_argument("--bind", default="127.0.0.1")
    parser.add_argument("--api-key", default="ci-api-key")
    parser.add_argument("--fixtures", default=str(Path(__file__).resolve().parent.parent / "fixtures"))
    args = parser.parse_args()

    handler = type(
        "MockArrHandler",
        (MockArrHandler,),
        {
            "kind": args.kind,
            "api_key": args.api_key,
            "fixtures_dir": Path(args.fixtures),
        },
    )

    server = ThreadingHTTPServer((args.bind, args.port), handler)
    print(f"mock {args.kind} listening on {args.bind}:{args.port} (api-key sha {args.api_key[:4]}...)")
    server.serve_forever()


if __name__ == "__main__":
    main()
