#!/usr/bin/env python3
"""Automated verification suite for Floorplan2Twin V1."""
from __future__ import annotations

import pathlib
import re
import subprocess
import sys
import tempfile
import threading
import unittest
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent
DIST = ROOT / "dist" / "floorplan2twin-studio.html"

SOURCE_FILES = (
    "index.html",
    "landing.html",
    "style.css",
    "presets.js",
    "renderer3d.js",
    "ha_connector.js",
    "editor2d.js",
    "exporter.js",
    "build_singlefile.py",
    "serve.py",
    "README.md",
)

def _load_forbidden_strings() -> tuple[str, ...]:
    base = [
        "192.168.1.",
        "cdn.jsdelivr",
        "unpkg.com",
        "cdnjs.cloudflare",
        "fonts.googleapis",
    ]
    denylist = ROOT.parent.parent / "private" / "pii_denylist.txt"
    if denylist.is_file():
        for line in denylist.read_text("utf-8").splitlines():
            tok = line.strip()
            if tok and not tok.startswith("#"):
                base.append(tok)
    return tuple(base)


FORBIDDEN_STRINGS = _load_forbidden_strings()


class Floorplan2TwinTests(unittest.TestCase):
    def test_all_files_present_and_zero_pii_zero_cdn(self) -> None:
        for name in SOURCE_FILES:
            p = ROOT / name
            self.assertTrue(p.is_file(), f"Missing {name}")
            txt = p.read_text("utf-8")
            for bad in FORBIDDEN_STRINGS:
                self.assertNotIn(bad.lower(), txt.lower(), f"Forbidden token {bad!r} in {name}")

    def test_landing_zero_cdn_assets(self) -> None:
        landing = (ROOT / "landing.html").read_text("utf-8")
        self.assertNotRegex(landing, r'<(?:script|link|img)\b[^>]*(?:src|href)=["\']https?://')
        for shot in (
            "screenshots/01-studio-dark-split.png",
            "screenshots/02-studio-thermal-split.png",
            "screenshots/03-studio-acoustic-3d.png",
        ):
            self.assertIn(shot, landing, f"landing.html missing screenshot ref {shot}")
            self.assertTrue((ROOT / shot).is_file(), f"Missing screenshot file {shot}")
        self.assertIn("index.html", landing)

    def test_js_and_python_syntax(self) -> None:
        for js in ("presets.js", "renderer3d.js", "ha_connector.js", "editor2d.js", "exporter.js"):
            r = subprocess.run(["node", "--check", str(ROOT / js)], capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, f"node --check failed for {js}: {r.stderr}")
        for py in ("build_singlefile.py", "serve.py"):
            r = subprocess.run([sys.executable, "-m", "py_compile", str(ROOT / py)], capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, f"py_compile failed for {py}: {r.stderr}")

    def test_singlefile_bundler_roundtrip(self) -> None:
        r = subprocess.run([sys.executable, str(ROOT / "build_singlefile.py")], cwd=str(ROOT), capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, f"bundler failed: {r.stderr}")
        self.assertTrue(DIST.is_file())
        html = DIST.read_text("utf-8")
        self.assertGreater(len(html), 100_000)
        self.assertNotRegex(html, r'<script[^>]+src=["\']https?://')
        self.assertNotRegex(html, r'<link[^>]+href=["\']https?://')
        for bad in FORBIDDEN_STRINGS:
            self.assertNotIn(bad.lower(), html.lower(), f"Forbidden token {bad!r} in dist bundle")

    def test_serve_loopback_and_csp(self) -> None:
        sys.path.insert(0, str(ROOT))
        import serve as f2t_serve

        srv = f2t_serve.make_server(host="127.0.0.1", port=0) if hasattr(f2t_serve, "make_server") else None
        if srv is None:
            # Start serve.py subprocess on an ephemeral high port
            proc = subprocess.Popen(
                [sys.executable, str(ROOT / "serve.py"), "--port", "18819"],
                cwd=str(ROOT),
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )
            try:
                import time
                for _ in range(30):
                    try:
                        with urllib.request.urlopen("http://127.0.0.1:18819/", timeout=2) as resp:
                            body = resp.read().decode("utf-8")
                            csp = resp.headers.get("Content-Security-Policy", "")
                            self.assertEqual(resp.status, 200)
                            self.assertIn("Floorplan2Twin", body)
                            self.assertIn("default-src 'self'", csp)
                            break
                    except Exception:
                        time.sleep(0.15)
                else:
                    self.fail("serve.py did not respond on 127.0.0.1:18819")
            finally:
                proc.terminate()
                proc.wait(timeout=5)
        else:
            port = srv.server_address[1]
            t = threading.Thread(target=srv.serve_forever, daemon=True)
            t.start()
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/", timeout=2) as resp:
                    self.assertEqual(resp.status, 200)
                    self.assertIn("default-src 'self'", resp.headers.get("Content-Security-Policy", ""))
            finally:
                srv.shutdown()
                srv.server_close()


if __name__ == "__main__":
    unittest.main()
