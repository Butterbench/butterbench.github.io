#!/usr/bin/env python3
"""Local preview server for Floorplan2Twin V1 Studio.

Binds strictly to 127.0.0.1 using Python stdlib ThreadingHTTPServer and applies
strict Content-Security-Policy headers blocking all external HTTP/HTTPS origins.
"""

from __future__ import annotations

import argparse
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent

CSP_HEADER = (
    "default-src 'self'; "
    "script-src 'self' 'unsafe-inline'; "
    "style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data: blob:; "
    "font-src 'self' data:; "
    "connect-src 'self' ws: wss:; "
    "object-src 'none'; "
    "base-uri 'self'; "
    "frame-ancestors 'self';"
)


class StudioHandler(SimpleHTTPRequestHandler):
    """Static file handler with strict local-only security headers."""

    def end_headers(self) -> None:
        self.send_header("Content-Security-Policy", CSP_HEADER)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main() -> None:
    parser = argparse.ArgumentParser(description="Serve Floorplan2Twin V1 Studio locally on 127.0.0.1")
    parser.add_argument("--port", type=int, default=8810, help="Local TCP port (default: 8810)")
    args = parser.parse_args()

    handler = functools.partial(StudioHandler, directory=str(ROOT))
    server = ThreadingHTTPServer(("127.0.0.1", args.port), handler)
    url = f"http://127.0.0.1:{args.port}/"
    print(f"Floorplan2Twin V1 Studio serving {ROOT}")
    print(f"Open: {url} (bound strictly to 127.0.0.1, zero external origins)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down local preview server.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
