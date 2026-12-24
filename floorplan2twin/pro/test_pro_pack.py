#!/usr/bin/env python3
"""Automated unit + Playwright E2E verification for Floorplan2Twin Pro Pack."""
from __future__ import annotations

import json
import pathlib
import subprocess
import sys
import tempfile
import unittest
from unittest import mock
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
PRO_DIR = ROOT / "pro"
DIST_HTML = ROOT / "dist" / "floorplan2twin-pro-studio.html"
DIST_ZIP = ROOT / "dist" / "floorplan2twin-pro-v1.zip"
SHOT_PRO = ROOT / "screenshots" / "04-pro-studio-showcase.png"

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


class Floorplan2TwinProTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        r = subprocess.run(
            [sys.executable, str(PRO_DIR / "build_pro_pack.py")],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
        )
        if r.returncode != 0:
            raise RuntimeError(f"build_pro_pack.py failed:\n{r.stdout}\n{r.stderr}")

    def test_01_zip_structure_and_zero_pii_zero_cdn(self) -> None:
        self.assertTrue(DIST_HTML.is_file(), "Missing dist/floorplan2twin-pro-studio.html")
        self.assertTrue(DIST_ZIP.is_file(), "Missing dist/floorplan2twin-pro-v1.zip")
        with zipfile.ZipFile(DIST_ZIP, "r") as zf:
            names = set(zf.namelist())
            self.assertIn("floorplan2twin-pro-studio.html", names)
            self.assertIn("README-PRO.md", names)
            self.assertNotIn("LICENSE-PRO.txt", names)
            self.assertIn("LICENSE-MIT.txt", names)
            for doc in ("README-PRO.md", "LICENSE-MIT.txt"):
                text = zf.read(doc).decode("utf-8")
                for stale in ("pro/", "serve.py", "index.html"):
                    self.assertNotIn(stale, text, f"{doc} names {stale!r}, which is not in the ZIP")
            blueprints = sorted(n for n in names if n.startswith("blueprints/") and n.endswith(".f2t.json"))
            samples = sorted(n for n in names if n.startswith("samples/"))
            self.assertGreaterEqual(len(blueprints), 12, f"Expected >=12 blueprints, got {len(blueprints)}")
            self.assertGreaterEqual(len(samples), 2, f"Expected >=2 samples, got {len(samples)}")
            for name in names:
                raw = zf.read(name).decode("utf-8")
                low = raw.lower()
                for bad in FORBIDDEN_STRINGS:
                    self.assertNotIn(bad.lower(), low, f"Forbidden token {bad!r} in ZIP entry {name}")
                if name.endswith(".f2t.json"):
                    parsed = json.loads(raw)
                    self.assertEqual(parsed.get("format"), "floorplan2twin")
                    proj = parsed.get("project") or {}
                    self.assertGreaterEqual(len(proj.get("rooms", [])), 3, f"Too few rooms in {name}")

    def test_forbidden_check_ignores_case(self) -> None:
        sys.path.insert(0, str(PRO_DIR))
        import build_pro_pack
        with mock.patch.object(build_pro_pack, "FORBIDDEN_TOKENS", ("SampleStreet",)):
            with self.assertRaises(RuntimeError):
                build_pro_pack.verify_zero_forbidden("12 samplestreet", "x")
            with self.assertRaises(RuntimeError):
                build_pro_pack.verify_zero_forbidden("12 SampleStreet", "x")

    def test_02_playwright_pro_studio_and_kiosk_export(self) -> None:
        from playwright.sync_api import sync_playwright

        sample_states = (PRO_DIR / "samples" / "ha-states-sample.json").read_text("utf-8")
        sample_history = (PRO_DIR / "samples" / "ha-history-24h-sample.json").read_text("utf-8")
        errors: list[str] = []

        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            page.on("pageerror", lambda e: errors.append(f"studio pageerror: {e}"))
            page.on("console", lambda m: errors.append(f"studio console.{m.type}: {m.text}") if m.type == "error" else None)

            page.goto(DIST_HTML.as_uri(), wait_until="load")
            page.wait_for_timeout(500)

            # 1. Verify 12+ blueprints merged into preset selector
            preset_count = page.evaluate("document.querySelectorAll('#presetSelect option').length")
            self.assertGreaterEqual(preset_count, 12, f"Expected >=12 presets, got {preset_count}")

            # 2. Switch to Courtyard Villa (pro blueprint) by index and verify rooms render
            villa_idx = page.evaluate(
                "String(window.F2T.PRESETS.findIndex(p => p.id === 'courtyard-villa'))"
            )
            self.assertNotEqual(villa_idx, "-1", "courtyard-villa missing from F2T.PRESETS")
            page.select_option("#presetSelect", villa_idx)
            page.wait_for_timeout(250)
            rooms_count = page.evaluate("Number(document.getElementById('hudRooms').textContent)")
            self.assertGreaterEqual(rooms_count, 6)

            # 3. Verify HA Auto-Mapper against sample states JSON
            mapped_count = page.evaluate(
                """(raw) => {
                    const res = window.F2T.Pro.autoMapEntities(JSON.parse(raw));
                    const items = (res && res.mappings) || [];
                    window.F2T.Pro.applyMappings(items);
                    return items.length;
                }""",
                sample_states,
            )
            self.assertGreaterEqual(mapped_count, 10, f"Expected >=10 mapped entities, got {mapped_count}")

            # 4. Verify Expanded Pro Prop insertion
            props_before = page.evaluate("Number(document.getElementById('deviceListCount').textContent)")
            page.evaluate("window.F2T.Pro.addProProp('solar_battery')")
            page.wait_for_timeout(150)
            props_after = page.evaluate("Number(document.getElementById('deviceListCount').textContent)")
            self.assertGreater(props_after, props_before)

            # 5. Verify 24h Thermal & Occupancy Timeline Replay with sample HA Recorder history
            page.evaluate(
                """(raw) => {
                    window.F2T.Pro.loadTimelineData(raw);
                    window.F2T.Pro.showTimelineBar(true);
                    window.F2T.Pro.setTimelineMinute(19 * 60 + 30);
                }""",
                sample_history,
            )
            page.wait_for_timeout(350)
            # Capture Pro Studio showcase screenshot (Thermal X-Ray + 24h Timeline bar active!)
            page.click('button[data-xray="thermal"]')
            page.wait_for_timeout(350)
            page.screenshot(path=str(SHOT_PRO))

            # 6. Export Wall-Tablet Kiosk HTML and verify in a clean browser page
            kiosk_html = page.evaluate(
                """() => {
                    window.F2T.Pro.setKioskOptions({ kiosk: true, lockCamera: true, nightDim: true });
                    document.getElementById('openExportBtn').click();
                    const opts = window.F2T.Pro.getKioskOptions();
                    const proj = window.F2T.PRESETS.find(p => p.id === 'courtyard-villa') || window.F2T.PRESETS[0];
                    const out = window.F2T.Exporter.buildStandaloneHtml(proj, Object.assign({ theme: 'blueprint', xray: 'architecture' }, opts));
                    return out.html;
                }"""
            )
            self.assertGreater(len(kiosk_html), 80_000)

            with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as tf:
                tf.write(kiosk_html)
                kiosk_path = pathlib.Path(tf.name)

            try:
                kpage = browser.new_page(viewport={"width": 1280, "height": 800})
                kpage.on("pageerror", lambda e: errors.append(f"kiosk pageerror: {e}"))
                kpage.on("console", lambda m: errors.append(f"kiosk console.{m.type}: {m.text}") if m.type == "error" else None)
                kpage.goto(kiosk_path.as_uri(), wait_until="load")
                kpage.wait_for_timeout(350)

                kiosk_checks = kpage.evaluate(
                    """() => {
                        const d = window.__F2T_DASHBOARD__;
                        const lockedInit = d.isCameraLocked();
                        d.checkNightDim(23, true);
                        const dimmedNight = d.isNightDimmed();
                        const nightTheme = document.documentElement.dataset.theme;
                        d.wakeNightDim();
                        const dimmedAfterWake = d.isNightDimmed();
                        d.checkNightDim(14, true);
                        const dayTheme = document.documentElement.dataset.theme;
                        return { lockedInit, dimmedNight, nightTheme, dimmedAfterWake, dayTheme };
                    }"""
                )
                self.assertTrue(kiosk_checks["lockedInit"])
                self.assertTrue(kiosk_checks["dimmedNight"])
                self.assertEqual(kiosk_checks["nightTheme"], "dark")
                self.assertFalse(kiosk_checks["dimmedAfterWake"])
                self.assertEqual(kiosk_checks["dayTheme"], "blueprint")
                kpage.close()
            finally:
                kiosk_path.unlink(missing_ok=True)

            browser.close()

        self.assertEqual(errors, [], f"Playwright console/page errors: {errors}")


if __name__ == "__main__":
    unittest.main()
