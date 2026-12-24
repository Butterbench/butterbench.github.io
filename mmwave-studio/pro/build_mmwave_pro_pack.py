#!/usr/bin/env python3
"""
build_mmwave_pro_pack.py — Zero-dependency builder & verifier for mmWaveStudio Pro V1 (Butterbench).

Builds:
  - mmwave-studio/dist/mmwave-studio.html (via build_singlefile.py)
  - mmwave-studio/dist/mmwave-studio-pro-v1.zip

Contents of dist/mmwave-studio-pro-v1.zip:
  - mmwave-studio.html
  - presets/01-bedroom-still-sleep-ld2410.yaml .. presets/10-garage-workshop-bay-ld2450.yaml
  - README-PRO.md
  - LICENSE-MIT.txt

Enforces:
  - Exactly 10 YAML presets present and syntactically valid
  - Zero external CDN links (<script src="http...">, <link href="http...">, <img src="http...">)
  - Zero external HTTP/HTTPS URLs, zero PII, zero private LAN IPs, zero hardware paths
"""

from __future__ import annotations

import importlib.util
import re
import sys
import zipfile
from pathlib import Path

PRO_DIR = Path(__file__).resolve().parent
ROOT = PRO_DIR.parent
DIST_DIR = ROOT / "dist"
PRESETS_DIR = PRO_DIR / "presets"
OUT_HTML = DIST_DIR / "mmwave-studio.html"
OUT_ZIP = DIST_DIR / "mmwave-studio-pro-v1.zip"

EXPECTED_PRESETS = [
    "01-bedroom-still-sleep-ld2410.yaml",
    "02-bathroom-steam-fan-filter-ld2410.yaml",
    "03-living-room-ceiling-fan-ld2410.yaml",
    "04-home-office-desk-lock-ld2410.yaml",
    "05-hallway-instant-entry-ld2410.yaml",
    "06-kitchen-counter-pet-filter-ld2410.yaml",
    "07-living-room-3zone-couch-tv-door-ld2450.yaml",
    "08-master-bedroom-dual-side-bed-ld2450.yaml",
    "09-open-studio-desk-bed-kitchen-ld2450.yaml",
    "10-garage-workshop-bay-ld2450.yaml",
]

DENYLIST = ROOT.parent.parent / "private" / "pii_denylist.txt"


def _load_forbidden_tokens(denylist: Path = DENYLIST) -> tuple[str, ...]:
    base = [
        "cdn.js" + "delivr",
        "un" + "pkg.com",
        "cdnjs.cloud" + "flare",
        "fonts.google" + "apis",
    ]
    if denylist.is_file():
        for line in denylist.read_text("utf-8").splitlines():
            tok = line.strip()
            if tok and not tok.startswith("#"):
                base.append(tok.lower())  # audit_text compares lower-cased text
    return tuple(base)


FORBIDDEN_TOKENS = _load_forbidden_tokens()

FORBIDDEN_REGEXES = [
    (r"https?://", "External URL / CDN detected"),
    (r"\b192\.168\.\d{1,3}\.\d{1,3}\b", "Private LAN IP (192.168.x.x) detected"),
    (r"\b10\.\d{1,3}\.\d{1,3}\.\d{1,3}\b", "Private LAN IP (10.x.x.x) detected"),
    (r"\b172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}\b", "Private LAN IP (172.16-31.x.x) detected"),
    (r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", "Email address (PII) detected"),
    (r"/dev/ttyUSB", "Hardware device path /dev/ttyUSB detected"),
]


def load_build_singlefile():
    spec = importlib.util.spec_from_file_location("build_singlefile", ROOT / "build_singlefile.py")
    if spec is None or spec.loader is None:
        raise RuntimeError("Cannot load build_singlefile.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def audit_text(text: str, label: str) -> None:
    low = text.lower()
    for token in FORBIDDEN_TOKENS:
        if token in low:
            raise RuntimeError(f"Forbidden token {token!r} found in {label}")
    for pattern, reason in FORBIDDEN_REGEXES:
        m = re.search(pattern, text)
        if m:
            raise RuntimeError(f"{reason} in {label}: {m.group(0)!r}")


def audit_html_zero_cdn(html: str, label: str) -> None:
    external_tags = re.findall(
        r'<(?:script|link|img)\b[^>]*(?:src|href)=["\']https?://[^"\']+["\']',
        html,
        flags=re.IGNORECASE,
    )
    if external_tags:
        raise RuntimeError(f"External CDN tag in {label}: {external_tags}")
    if re.search(r"<script\s+src=", html, flags=re.IGNORECASE):
        raise RuntimeError(f"Non-inlined <script src=...> in {label}")
    if re.search(r'<link[^>]+rel=["\']stylesheet["\']', html, flags=re.IGNORECASE):
        raise RuntimeError(f"Non-inlined stylesheet <link> in {label}")


def validate_preset_yaml(path: Path) -> None:
    text = path.read_text(encoding="utf-8")
    if "\t" in text:
        raise RuntimeError(f"Tab indentation found in {path.name}")
    audit_text(text, path.name)

    try:
        import yaml  # type: ignore

        data = yaml.safe_load(text)
        if not isinstance(data, dict):
            raise RuntimeError(f"{path.name} did not parse to a YAML mapping")
        for req_key in ("substitutions", "esphome", "esp32", "uart", "binary_sensor", "sensor", "number", "button"):
            if req_key not in data:
                raise RuntimeError(f"{path.name} missing required ESPHome key: {req_key}")
        if "ld2410" in path.name and "ld2410" not in data:
            raise RuntimeError(f"{path.name} missing 'ld2410' component")
        if "ld2450" in path.name and "ld2450" not in data:
            raise RuntimeError(f"{path.name} missing 'ld2450' component")
    except ImportError:
        for req_key in ("substitutions:", "esphome:", "esp32:", "uart:", "binary_sensor:", "number:", "button:"):
            if req_key not in text:
                raise RuntimeError(f"{path.name} missing required ESPHome section: {req_key}")


def build_pro_pack() -> Path:
    # 1. Build fresh standalone single-file HTML
    bundler = load_build_singlefile()
    html_path = bundler.build_singlefile(OUT_HTML)
    html_text = html_path.read_text(encoding="utf-8")
    audit_html_zero_cdn(html_text, html_path.name)
    audit_text(html_text, html_path.name)

    # 2. Verify README-PRO.md and LICENSE-MIT.txt
    readme_path = PRO_DIR / "README-PRO.md"
    mit_path = ROOT / "LICENSE-MIT.txt"
    for doc_path in (readme_path, mit_path):
        if not doc_path.is_file():
            raise FileNotFoundError(f"Missing required Pro doc: {doc_path}")
        audit_text(doc_path.read_text(encoding="utf-8"), doc_path.name)

    # 3. Verify all 10 room calibration YAML presets
    preset_paths: list[Path] = []
    for fname in EXPECTED_PRESETS:
        p = PRESETS_DIR / fname
        if not p.is_file():
            raise FileNotFoundError(f"Missing expected preset blueprint: {p}")
        validate_preset_yaml(p)
        preset_paths.append(p)

    # 4. Package deterministic ZIP
    DIST_DIR.mkdir(parents=True, exist_ok=True)
    fixed_time = (2026, 1, 1, 0, 0, 0)

    def add_file(zf: zipfile.ZipFile, src: Path, arcname: str) -> None:
        info = zipfile.ZipInfo(arcname, date_time=fixed_time)
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = 0o644 << 16
        zf.writestr(info, src.read_bytes(), compress_type=zipfile.ZIP_DEFLATED)

    with zipfile.ZipFile(OUT_ZIP, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        add_file(zf, html_path, "mmwave-studio.html")
        for p in preset_paths:
            add_file(zf, p, f"presets/{p.name}")
        add_file(zf, readme_path, "README-PRO.md")
        add_file(zf, mit_path, "LICENSE-MIT.txt")

    # 5. Verify ZIP integrity & audit contents
    with zipfile.ZipFile(OUT_ZIP, "r") as zf:
        bad = zf.testzip()
        if bad is not None:
            raise RuntimeError(f"Corrupt ZIP member: {bad}")
        names = zf.namelist()
        expected_count = 1 + len(EXPECTED_PRESETS) + 2
        if len(names) != expected_count:
            raise RuntimeError(f"Unexpected ZIP entry count: {len(names)} != {expected_count}")

    return OUT_ZIP


def main() -> int:
    if not DENYLIST.is_file():
        print("WARNING: no private denylist found; names were NOT checked. Build from the main checkout.", file=sys.stderr)
    if "<COPYRIGHT HOLDER" in (ROOT / "LICENSE-MIT.txt").read_text(encoding="utf-8"):
        print("WARNING: LICENSE-MIT.txt has no copyright holder yet. Do not publish this ZIP.", file=sys.stderr)
    zip_path = build_pro_pack()
    html_kb = OUT_HTML.stat().st_size / 1024.0
    zip_kb = zip_path.stat().st_size / 1024.0
    print(f"Verified zero-CDN/zero-PII bundle: {OUT_HTML} ({html_kb:.1f} KiB)")
    print(f"Packaged mmWaveStudio Pro ZIP:     {zip_path} ({zip_kb:.1f} KiB, {len(EXPECTED_PRESETS) + 3} files)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
