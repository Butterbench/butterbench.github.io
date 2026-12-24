#!/usr/bin/env python3
"""Zero-dependency single-file bundler for Floorplan2Twin V1 Studio.

Inlines style.css, presets.js, renderer3d.js, ha_connector.js, editor2d.js,
and exporter.js into dist/floorplan2twin-studio.html with strict </script>
escaping and zero external CDN dependencies.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DIST_DIR = ROOT / "dist"
OUT_FILE = DIST_DIR / "floorplan2twin-studio.html"

JS_FILES = [
    "presets.js",
    "renderer3d.js",
    "ha_connector.js",
    "editor2d.js",
    "exporter.js",
]


def escape_script_body(code: str) -> str:
    """Prevent premature </script> closing inside inlined JavaScript."""
    return re.sub(r"</script", r"<\\/script", code, flags=re.IGNORECASE)


def escape_json_for_script(obj: object) -> str:
    """Safely serialize JSON for embedding inside an HTML <script> tag."""
    return (
        json.dumps(obj, ensure_ascii=False)
        .replace("<", "\\u003c")
        .replace(">", "\\u003e")
        .replace("&", "\\u0026")
        .replace("\u2028", "\\u2028")
        .replace("\u2029", "\\u2029")
    )


def verify_zero_cdn(html: str) -> None:
    """Assert that the bundled output contains zero external CDN script/style refs."""
    external_tags = re.findall(
        r'<(?:script|link)\b[^>]*(?:src|href)=["\']https?://[^"\']+["\']',
        html,
        flags=re.IGNORECASE,
    )
    if external_tags:
        raise RuntimeError(f"External CDN tag detected in bundle: {external_tags}")


def build() -> Path:
    index_path = ROOT / "index.html"
    css_path = ROOT / "style.css"

    missing = [p.name for p in [index_path, css_path, *(ROOT / f for f in JS_FILES)] if not p.is_file()]
    if missing:
        raise FileNotFoundError(f"Missing required source files: {', '.join(missing)}")

    html = index_path.read_text(encoding="utf-8")
    css = css_path.read_text(encoding="utf-8")

    # Inline stylesheet
    css_tag_re = re.compile(r'<link\s+rel=["\']stylesheet["\']\s+href=["\']style\.css["\']\s*/?>', re.IGNORECASE)
    if not css_tag_re.search(html):
        raise RuntimeError("Could not locate <link rel=\"stylesheet\" href=\"style.css\"> in index.html")
    html = css_tag_re.sub(lambda _: f"<style>\n{css}\n</style>", html, count=1)

    sources: dict[str, str] = {}
    for fname in JS_FILES:
        sources[fname] = (ROOT / fname).read_text(encoding="utf-8")

    # Embed raw renderer3d.js & ha_connector.js strings so the standalone exporter
    # works identically even when dist/floorplan2twin-studio.html is opened via file://
    embedded_sources_payload = escape_json_for_script(
        {
            "renderer3d": sources["renderer3d.js"],
            "ha_connector": sources["ha_connector.js"],
        }
    )
    embedded_sources_tag = (
        f"<script>window.__F2T_BUNDLE_SOURCES__ = {embedded_sources_payload};</script>"
    )

    for fname in JS_FILES:
        script_re = re.compile(
            rf'<script\s+src=["\']{re.escape(fname)}["\']\s*></script>',
            re.IGNORECASE,
        )
        if not script_re.search(html):
            raise RuntimeError(f"Could not locate <script src=\"{fname}\"></script> in index.html")
        body = escape_script_body(sources[fname])
        replacement = f"<script>\n{body}\n</script>"
        if fname == "exporter.js":
            replacement = f"{embedded_sources_tag}\n{replacement}"
        html = script_re.sub(lambda _, r=replacement: r, html, count=1)

    verify_zero_cdn(html)

    DIST_DIR.mkdir(parents=True, exist_ok=True)
    OUT_FILE.write_text(html, encoding="utf-8")

    total_bytes = OUT_FILE.stat().st_size
    print(f"Built {OUT_FILE} ({total_bytes:,} bytes / {total_bytes / 1024:.1f} KB)")
    print("Zero external CDN dependencies verified.")
    return OUT_FILE


if __name__ == "__main__":
    try:
        build()
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
