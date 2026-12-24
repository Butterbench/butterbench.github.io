#!/usr/bin/env python3
"""Zero-dependency single-file Pro Studio & release ZIP packager for Floorplan2Twin Pro V1.

Builds:
  - floorplan2twin/dist/floorplan2twin-pro-studio.html
  - floorplan2twin/dist/floorplan2twin-pro-v1.zip

Inlines style.css, core JS files, pro/pro_blueprints.js (if present),
pro/pro_tools.js, and window.__F2T_BUNDLE_SOURCES__ so offline file:// export
works identically without any web server or external CDN.
"""

from __future__ import annotations

import json
import re
import sys
import zipfile
from pathlib import Path

PRO_DIR = Path(__file__).resolve().parent
ROOT = PRO_DIR.parent
DIST_DIR = ROOT / "dist"
OUT_HTML = DIST_DIR / "floorplan2twin-pro-studio.html"
OUT_ZIP = DIST_DIR / "floorplan2twin-pro-v1.zip"

CORE_JS_FILES = [
    "presets.js",
    "renderer3d.js",
    "ha_connector.js",
    "editor2d.js",
    "exporter.js",
]

DENYLIST = ROOT.parent.parent / "private" / "pii_denylist.txt"


def _load_forbidden_tokens() -> tuple[str, ...]:
    base = [
        "192.168." + "1.",
        "10.1." + "30.",
        "cdn.js" + "delivr",
        "un" + "pkg.com",
        "cdnjs.cloud" + "flare",
        "fonts.google" + "apis",
    ]
    if DENYLIST.is_file():
        for line in DENYLIST.read_text("utf-8").splitlines():
            tok = line.strip()
            if tok and not tok.startswith("#"):
                base.append(tok)
    return tuple(base)


FORBIDDEN_TOKENS = _load_forbidden_tokens()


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


def verify_zero_cdn(html: str, label: str = "HTML") -> None:
    """Assert zero external CDN <script src="http..."> or <link href="http..."> tags."""
    external_tags = re.findall(
        r'<(?:script|link)\b[^>]*(?:src|href)=["\']https?://[^"\']+["\']',
        html,
        flags=re.IGNORECASE,
    )
    if external_tags:
        raise RuntimeError(f"External CDN tag detected in {label}: {external_tags}")


def verify_zero_forbidden(text: str, label: str) -> None:
    """Assert zero PII or forbidden strings in packaged output."""
    low = text.lower()
    for token in FORBIDDEN_TOKENS:
        if token.lower() in low:
            raise RuntimeError(f"Forbidden token {token!r} detected in {label}")


def build_pro_html() -> tuple[Path, str]:
    index_path = ROOT / "index.html"
    css_path = ROOT / "style.css"
    pro_tools_path = PRO_DIR / "pro_tools.js"
    pro_blueprints_path = PRO_DIR / "pro_blueprints.js"

    required = [index_path, css_path, pro_tools_path, *(ROOT / f for f in CORE_JS_FILES)]
    missing = [str(p.relative_to(ROOT)) for p in required if not p.is_file()]
    if missing:
        raise FileNotFoundError(f"Missing required source files: {', '.join(missing)}")

    html = index_path.read_text(encoding="utf-8")
    css = css_path.read_text(encoding="utf-8")

    # Inline stylesheet
    css_tag_re = re.compile(
        r'<link\s+rel=["\']stylesheet["\']\s+href=["\']style\.css["\']\s*/?>',
        re.IGNORECASE,
    )
    if not css_tag_re.search(html):
        raise RuntimeError('Could not locate <link rel="stylesheet" href="style.css"> in index.html')
    html = css_tag_re.sub(lambda _: f"<style>\n{css}\n</style>", html, count=1)

    sources: dict[str, str] = {}
    for fname in CORE_JS_FILES:
        sources[fname] = (ROOT / fname).read_text(encoding="utf-8")

    pro_tools_src = pro_tools_path.read_text(encoding="utf-8")
    pro_blueprints_src = (
        pro_blueprints_path.read_text(encoding="utf-8")
        if pro_blueprints_path.is_file()
        else None
    )

    # Embed raw renderer3d.js & ha_connector.js for offline file:// standalone HTML export
    embedded_sources_payload = escape_json_for_script(
        {
            "renderer3d": sources["renderer3d.js"],
            "ha_connector": sources["ha_connector.js"],
        }
    )
    embedded_sources_tag = (
        f"<script>window.__F2T_BUNDLE_SOURCES__ = {embedded_sources_payload};</script>"
    )

    for fname in CORE_JS_FILES:
        script_re = re.compile(
            rf'<script\s+src=["\']{re.escape(fname)}["\']\s*></script>',
            re.IGNORECASE,
        )
        if not script_re.search(html):
            raise RuntimeError(f'Could not locate <script src="{fname}"></script> in index.html')
        body = escape_script_body(sources[fname])
        parts = [f"<script>\n{body}\n</script>"]

        if fname == "presets.js" and pro_blueprints_src is not None:
            bp_body = escape_script_body(pro_blueprints_src)
            parts.append(f"<script>\n{bp_body}\n</script>")

        if fname == "exporter.js":
            tools_body = escape_script_body(pro_tools_src)
            parts = [
                embedded_sources_tag,
                parts[0],
                f"<script>\n{tools_body}\n</script>",
            ]

        replacement = "\n".join(parts)
        html = script_re.sub(lambda _, r=replacement: r, html, count=1)

    verify_zero_cdn(html, str(OUT_HTML.name))
    verify_zero_forbidden(html, str(OUT_HTML.name))

    DIST_DIR.mkdir(parents=True, exist_ok=True)
    OUT_HTML.write_text(html, encoding="utf-8")
    return OUT_HTML, html


def build_pro_zip(html_text: str) -> tuple[Path, list[str]]:
    DIST_DIR.mkdir(parents=True, exist_ok=True)
    included: list[str] = []

    with zipfile.ZipFile(OUT_ZIP, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        # 1. Offline Pro Studio single-file HTML
        zf.writestr("floorplan2twin-pro-studio.html", html_text.encode("utf-8"))
        included.append("floorplan2twin-pro-studio.html")

        # 2. All blueprints/*.f2t.json from pro/blueprints/
        blueprints_dir = PRO_DIR / "blueprints"
        if blueprints_dir.is_dir():
            for bp_file in sorted(blueprints_dir.glob("*.f2t.json")):
                if not bp_file.is_file():
                    continue
                content = bp_file.read_text(encoding="utf-8")
                verify_zero_forbidden(content, f"blueprints/{bp_file.name}")
                arcname = f"blueprints/{bp_file.name}"
                zf.writestr(arcname, content.encode("utf-8"))
                included.append(arcname)

        # 3. All samples/* from pro/samples/
        samples_dir = PRO_DIR / "samples"
        if samples_dir.is_dir():
            for sample_file in sorted(samples_dir.iterdir()):
                if not sample_file.is_file():
                    continue
                content = sample_file.read_text(encoding="utf-8")
                verify_zero_forbidden(content, f"samples/{sample_file.name}")
                arcname = f"samples/{sample_file.name}"
                zf.writestr(arcname, content.encode("utf-8"))
                included.append(arcname)

        # 4. README-PRO.md and LICENSE-MIT.txt
        readme_path = PRO_DIR / "README-PRO.md"
        readme_text = readme_path.read_text(encoding="utf-8")
        verify_zero_forbidden(readme_text, "README-PRO.md")
        zf.writestr("README-PRO.md", readme_text.encode("utf-8"))
        included.append("README-PRO.md")

        mit_text = (ROOT / "LICENSE-MIT.txt").read_text(encoding="utf-8")
        verify_zero_forbidden(mit_text, "LICENSE-MIT.txt")
        zf.writestr("LICENSE-MIT.txt", mit_text.encode("utf-8"))
        included.append("LICENSE-MIT.txt")

    # Independent verification pass reading back from the generated ZIP
    with zipfile.ZipFile(OUT_ZIP, "r") as zf:
        for info in zf.infolist():
            raw = zf.read(info.filename).decode("utf-8", errors="replace")
            verify_zero_forbidden(raw, f"ZIP:{info.filename}")
            if info.filename.endswith(".html"):
                verify_zero_cdn(raw, f"ZIP:{info.filename}")

    return OUT_ZIP, included


def main() -> int:
    out_html, html_text = build_pro_html()
    out_zip, files = build_pro_zip(html_text)

    html_kb = out_html.stat().st_size / 1024
    zip_kb = out_zip.stat().st_size / 1024
    bp_count = sum(1 for f in files if f.startswith("blueprints/"))
    sample_count = sum(1 for f in files if f.startswith("samples/"))
    has_bp_js = (PRO_DIR / "pro_blueprints.js").is_file()

    print(f"Built {out_html} ({html_kb:.1f} KB) [pro_blueprints.js={'yes' if has_bp_js else 'no'}]")
    print(f"Packaged {out_zip} ({zip_kb:.1f} KB, {len(files)} files: {bp_count} blueprints, {sample_count} samples)")
    print("Verified: zero external CDN tags and zero forbidden tokens across HTML + ZIP.")
    if not DENYLIST.is_file():
        print(f"WARNING: {DENYLIST} is missing, so personal data was NOT checked.", file=sys.stderr)
    if "<COPYRIGHT HOLDER" in (ROOT / "LICENSE-MIT.txt").read_text(encoding="utf-8"):
        print("WARNING: LICENSE-MIT.txt has no copyright holder yet. Do not publish this ZIP.", file=sys.stderr)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
