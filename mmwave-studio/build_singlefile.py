#!/usr/bin/env python3
"""
build_singlefile.py — Zero-dependency single-file HTML bundler for mmWaveStudio V1.
Inlines style.css and all local JS modules into dist/mmwave-studio.html.
"""
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parent
DIST_DIR = ROOT / "dist"
OUTPUT_HTML = DIST_DIR / "mmwave-studio.html"


def build_singlefile(output_path: Path = OUTPUT_HTML) -> Path:
    index_path = ROOT / "index.html"
    html = index_path.read_text(encoding="utf-8")

    # Inline <link rel="stylesheet" href="...">
    def inline_css(match: re.Match) -> str:
        href = match.group(1)
        css_file = (ROOT / href).resolve()
        if not css_file.is_file():
            raise FileNotFoundError(f"Stylesheet not found: {css_file}")
        css = css_file.read_text(encoding="utf-8")
        return f"<style>\n{css}\n  </style>"

    html = re.sub(
        r'<link\s+rel="stylesheet"\s+href="([^"]+)"\s*/?>',
        inline_css,
        html,
    )

    # Inline <script src="..."></script>
    def inline_js(match: re.Match) -> str:
        src = match.group(1)
        js_file = (ROOT / src).resolve()
        if not js_file.is_file():
            raise FileNotFoundError(f"Script not found: {js_file}")
        js = js_file.read_text(encoding="utf-8")
        # Escape accidental </script> sequences inside JS strings if any
        js_safe = js.replace("</script>", "<\\/script>")
        return f"<script>\n{js_safe}\n  </script>"

    html = re.sub(
        r'<script\s+src="([^"]+)"\s*></script>',
        inline_js,
        html,
    )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(html, encoding="utf-8")
    return output_path


def main() -> int:
    out = build_singlefile()
    size_kb = out.stat().st_size / 1024.0
    print(f"Built standalone bundle: {out} ({size_kb:.1f} KiB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
