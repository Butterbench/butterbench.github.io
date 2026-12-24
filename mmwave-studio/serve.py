#!/usr/bin/env python3
"""
serve.py — Zero-dependency local HTTP server for mmWaveStudio V1.
Binds strictly to 127.0.0.1:8812 by default.
"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent


class QuietHandler(SimpleHTTPRequestHandler):
    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()


def main() -> int:
    parser = argparse.ArgumentParser(description="Serve mmWaveStudio V1 locally")
    parser.add_argument("--host", default="127.0.0.1", help="Bind host (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8812, help="Bind port (default: 8812)")
    args = parser.parse_args()

    handler = partial(QuietHandler, directory=str(ROOT))
    server = ThreadingHTTPServer((args.host, args.port), handler)
    print(f"mmWaveStudio V1 serving {ROOT} at http://{args.host}:{args.port}/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down mmWaveStudio server.")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
