#!/usr/bin/env python3
"""
test_mmwave_studio.py — Comprehensive verification suite for mmWaveStudio V1:
  1. LD2410 & LD2450 binary protocol frame parsing + malformed/partial buffer recovery (Node.js)
  2. ESPHome YAML generation & diff engine validation (Node.js + structural checks)
  3. Zero-PII & Zero-CDN static audit across source & bundled HTML
  4. Single-file bundler round-trip (dist/mmwave-studio.html)
  5. Headless Playwright E2E check (0 console/page errors, interactive flows, 1440x900 screenshot)
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import re
import subprocess
import sys
import threading
import unittest

ROOT = Path(__file__).resolve().parent
DIST_HTML = ROOT / "dist" / "mmwave-studio.html"
SCREENSHOT_PATH = ROOT / "screenshots" / "01-mmwave-studio.png"

SOURCE_FILES = [
    "index.html",
    "style.css",
    "ld2410_proto.js",
    "radar_canvas.js",
    "yaml_exporter.js",
    "app.js",
    "build_singlefile.py",
    "serve.py",
    "README.md",
]


class SilentHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_ephemeral_server(directory: Path):
    handler = partial(SilentHandler, directory=str(directory))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, port


class TestMMWaveStudio(unittest.TestCase):
    def test_01_ld2410_and_ld2450_binary_protocol(self):
        """Verify normal frames, engineering frames (with/without aux), chunking, garbage recovery, and LD2450."""
        js_script = r"""
const assert = require('assert');
const P = require('./ld2410_proto.js');

// 1. Valid LD2410 Normal Frame (dataType 0x02)
const normalRaw = P.buildLD2410NormalFrame({
  targetState: 0x03,
  movingDistanceCm: 185,
  movingEnergy: 76,
  stillDistanceCm: 190,
  stillEnergy: 84,
  detectionDistanceCm: 185,
});
assert.strictEqual(normalRaw.length, 23);
assert.deepStrictEqual(Array.from(normalRaw.slice(0, 4)), [0xF4, 0xF3, 0xF2, 0xF1]);
assert.deepStrictEqual(Array.from(normalRaw.slice(-4)), [0xF8, 0xF7, 0xF6, 0xF5]);

const parser = new P.LD2410StreamParser();
const fNorm = parser.push(normalRaw);
assert.strictEqual(fNorm.length, 1);
assert.strictEqual(fNorm[0].mode, 'normal');
assert.strictEqual(fNorm[0].targetState, 'moving_and_still');
assert.strictEqual(fNorm[0].movingDistanceCm, 185);
assert.strictEqual(fNorm[0].movingEnergy, 76);
assert.strictEqual(fNorm[0].stillDistanceCm, 190);
assert.strictEqual(fNorm[0].stillEnergy, 84);
assert.strictEqual(fNorm[0].detectionDistanceCm, 185);
assert.strictEqual(fNorm[0].movingGateEnergies, null);

// 2. Valid LD2410 Engineering Frame (standard 33-byte payload, 43 bytes total)
const engMove = [12, 24, 88, 55, 42, 10, 8, 5, 3];
const engStill = [15, 20, 79, 22, 18, 49, 9, 6, 4];
const engRaw = P.buildLD2410EngineeringFrame({
  targetState: 0x01,
  movingDistanceCm: 215,
  movingEnergy: 88,
  stillDistanceCm: 210,
  stillEnergy: 79,
  detectionDistanceCm: 215,
  movingGateEnergies: engMove,
  stillGateEnergies: engStill,
});
assert.strictEqual(engRaw.length, 43);
const fEng = parser.push(engRaw);
assert.strictEqual(fEng.length, 1);
assert.strictEqual(fEng[0].mode, 'engineering');
assert.deepStrictEqual(fEng[0].movingGateEnergies, engMove);
assert.deepStrictEqual(fEng[0].stillGateEnergies, engStill);
assert.strictEqual(fEng[0].lightSensor, null);

// 3. Valid LD2410B/C Engineering Frame with Light + OUT Pin aux bytes (45 bytes total)
const engAuxRaw = P.buildLD2410EngineeringFrame({
  targetState: 0x02,
  movingDistanceCm: 0,
  movingEnergy: 0,
  stillDistanceCm: 310,
  stillEnergy: 92,
  detectionDistanceCm: 310,
  movingGateEnergies: engMove,
  stillGateEnergies: engStill,
  lightSensor: 201,
  outPinState: true,
});
assert.strictEqual(engAuxRaw.length, 45);
const fAux = parser.push(engAuxRaw);
assert.strictEqual(fAux.length, 1);
assert.strictEqual(fAux[0].lightSensor, 201);
assert.strictEqual(fAux[0].outPinState, true);

// 4. Malformed leading noise + fake header + corrupted footer + byte-by-byte partial delivery recovery
const corrupted = new Uint8Array(engRaw);
corrupted[corrupted.length - 1] = 0x00; // corrupt footer
const combined = new Uint8Array(7 + corrupted.length + normalRaw.length + engAuxRaw.length);
combined.set([0xDE, 0xAD, 0xF4, 0xF3, 0x00, 0x99, 0x11], 0);
combined.set(corrupted, 7);
combined.set(normalRaw, 7 + corrupted.length);
combined.set(engAuxRaw, 7 + corrupted.length + normalRaw.length);

const p2 = new P.LD2410StreamParser();
const recovered = [];
for (let i = 0; i < combined.length; i += 3) {
  recovered.push(...p2.push(combined.slice(i, i + 3)));
}
assert.strictEqual(recovered.length, 2, 'Should recover both valid frames after garbage & corrupted frame');
assert.strictEqual(recovered[0].mode, 'normal');
assert.strictEqual(recovered[1].mode, 'engineering');
assert.ok(p2.stats.framesDropped >= 1, 'Should record dropped corrupted frame');

// 5. Command frame format verification (Enable Config / Enable Engineering / End Config)
const cmdEng = P.buildLD2410EnableEngineeringCmd();
assert.deepStrictEqual(Array.from(cmdEng), [0xFD, 0xFC, 0xFB, 0xFA, 0x02, 0x00, 0x62, 0x00, 0x04, 0x03, 0x02, 0x01]);

// 6. LD2450 30-byte frame encode/decode (positive + negative sign-magnitude X & speed)
const raw50 = P.buildLD2450Frame([
  { active: true, xMm: -1250, yMm: 2400, speedCms: -35, resolutionMm: 360 },
  { active: true, xMm: 820, yMm: 3100, speedCms: 22, resolutionMm: 360 },
  { active: false },
]);
assert.strictEqual(raw50.length, 30);
const p50 = new P.LD2450StreamParser();
const noisy50 = new Uint8Array([0x01, 0xAA, 0xFF, 0x00, ...raw50]);
const parsed50 = p50.push(noisy50);
assert.strictEqual(parsed50.length, 1);
assert.strictEqual(parsed50[0].activeCount, 2);
assert.strictEqual(parsed50[0].targets[0].xMm, -1250);
assert.strictEqual(parsed50[0].targets[0].yMm, 2400);
assert.strictEqual(parsed50[0].targets[0].speedCms, -35);
assert.strictEqual(parsed50[0].targets[1].xMm, 820);
assert.strictEqual(parsed50[0].targets[2].active, false);

console.log('PROTO_OK');
"""
        res = subprocess.run(
            ["node", "-e", js_script],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(res.returncode, 0, f"Node protocol test failed:\n{res.stderr}\n{res.stdout}")
        self.assertIn("PROTO_OK", res.stdout)

    def test_02_yaml_exporter_and_diff(self):
        """Verify generated ESPHome YAML for LD2410 & LD2450 and diff engine."""
        js_script = r"""
const assert = require('assert');
const E = require('./yaml_exporter.js');

const base2410 = E.generateLD2410Yaml({ deviceName: 'office_radar', boardKey: 'esp32s3' });
const cal2410 = E.generateLD2410Yaml({
  deviceName: 'office_radar',
  boardKey: 'esp32s3',
  includeGateSensors: true,
  moveThresholds: [50, 50, 45, 72, 61, 25, 20, 20, 20],
  stillThresholds: [100, 100, 45, 45, 35, 65, 25, 25, 25],
});

assert.ok(cal2410.includes('device_name: office_radar'));
assert.ok(cal2410.includes('board: esp32-s3-devkitc-1'));
assert.ok(cal2410.includes('baud_rate: 256000'));
assert.ok(cal2410.includes('ld2410:'));
assert.ok(cal2410.includes('platform: ld2410'));
assert.ok(cal2410.includes('g0:'));
assert.ok(cal2410.includes('g8:'));
assert.ok(cal2410.includes('value: 72'));
assert.ok(cal2410.includes('value: 65'));

const diff = E.computeLineDiff(base2410, cal2410);
assert.ok(diff.some(d => d.type === 'add'), 'Diff should show added lines');
assert.ok(diff.some(d => d.type === 'del'), 'Diff should show removed lines');

const yaml2450 = E.generateLD2450Yaml({ deviceName: 'studio_radar', boardKey: 'esp32c3', baudRate: 115200 });
assert.ok(yaml2450.includes('ld2450:'));
assert.ok(yaml2450.includes('board: esp32-c3-devkitm-1'));
assert.ok(yaml2450.includes('baud_rate: 115200'));
assert.ok(yaml2450.includes('zone_1:'));
assert.ok(yaml2450.includes('zone_2:'));
assert.ok(yaml2450.includes('zone_3:'));
assert.ok(yaml2450.includes('in_excl'));

const yaml9600 = E.generateLD2410Yaml({ deviceName: 'legacy_radar', baudRate: 9600 });
assert.ok(yaml9600.includes('baud_rate: 9600'));

console.log(JSON.stringify({ cal2410, yaml2450 }));
"""
        res = subprocess.run(
            ["node", "-e", js_script],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(res.returncode, 0, f"YAML exporter test failed:\n{res.stderr}\n{res.stdout}")
        data = json.loads(res.stdout)

        # Optional PyYAML strict parse if installed
        try:
            import yaml  # type: ignore
            for key in ("cal2410", "yaml2450"):
                parsed = yaml.safe_load(data[key])
                self.assertIsInstance(parsed, dict)
                self.assertIn("uart", parsed)
                self.assertIn("binary_sensor", parsed)
                self.assertIn("number", parsed)
        except ImportError:
            # Structural indentation check fallback
            for key in ("cal2410", "yaml2450"):
                self.assertNotIn("\t", data[key])
                self.assertIn("uart:\n", data[key])

    def test_03_singlefile_bundle_and_zero_cdn_zero_pii(self):
        """Build dist/mmwave-studio.html and enforce zero external CDNs, zero PII, zero LAN IPs, zero hardware paths."""
        build_res = subprocess.run(
            [sys.executable, str(ROOT / "build_singlefile.py")],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(build_res.returncode, 0, f"Bundler failed:\n{build_res.stderr}")
        self.assertTrue(DIST_HTML.is_file(), "dist/mmwave-studio.html was not created")

        bundle_text = DIST_HTML.read_text(encoding="utf-8")
        self.assertGreater(len(bundle_text), 20_000, "Bundle unexpectedly small")
        self.assertNotRegex(bundle_text, r'<script\s+src=', "Bundle must inline all scripts")
        self.assertNotRegex(bundle_text, r'<link[^>]+rel="stylesheet"', "Bundle must inline all stylesheets")

        # Audit all source files + bundled HTML
        audit_targets = [ROOT / name for name in SOURCE_FILES] + [DIST_HTML]
        forbidden_patterns = [
            (r'https?://(?!127\.0\.0\.1|localhost|\{args\.host\})', "External URL / CDN link detected"),
            (r'\b192\.168\.\d{1,3}\.\d{1,3}\b', "Private LAN IP (192.168.x.x) detected"),
            (r'\b10\.\d{1,3}\.\d{1,3}\.\d{1,3}\b', "Private LAN IP (10.x.x.x) detected"),
            (r'\b172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}\b', "Private LAN IP (172.16-31.x.x) detected"),
            (r'/dev/ttyUSB', "Hardware device path /dev/ttyUSB referenced"),
        ]
        for path in audit_targets:
            text = path.read_text(encoding="utf-8")
            for pat, reason in forbidden_patterns:
                self.assertIsNone(
                    re.search(pat, text),
                    f"{reason} in {path.name}",
                )

    def test_04_playwright_e2e_and_screenshot(self):
        """Run headless Chromium E2E checks on both index.html and dist/mmwave-studio.html + capture 1440x900 screenshot."""
        from playwright.sync_api import sync_playwright

        server, port = start_ephemeral_server(ROOT)
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True)
                context = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
                page = context.new_page()

                console_errors = []
                page_errors = []
                page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
                page.on("pageerror", lambda err: page_errors.append(str(err)))

                # 1. Load live app
                page.goto(f"http://127.0.0.1:{port}/index.html", wait_until="networkidle")
                page.wait_for_timeout(450)

                # Verify canvas & equalizer rendered with live binary frames parsed
                stats_text = page.locator("#proto-stats").inner_text()
                self.assertIn("LD2410 Engineering Frame", stats_text)
                self.assertIn("Dropped: 0", stats_text)

                hex_text = page.locator("#proto-hex").inner_text()
                self.assertTrue(hex_text.startswith("F4 F3 F2 F1"), f"Unexpected hex: {hex_text}")

                # Verify initial false triggers are visibly flagged (Ceiling Fan g3-g4 + Pet g5)
                false_hud = page.locator("#hud-false").inner_text()
                self.assertIn("FALSE TRIGGERS", false_hud)

                # Capture crisp 1440x900 screenshot in rich default LD2410 view
                SCREENSHOT_PATH.parent.mkdir(parents=True, exist_ok=True)
                page.screenshot(path=str(SCREENSHOT_PATH), full_page=False)
                self.assertTrue(SCREENSHOT_PATH.is_file())
                self.assertGreater(SCREENSHOT_PATH.stat().st_size, 30_000)

                # 2. Test 1-click Auto-Calibrate Empty Room (5s) wizard end-to-end
                page.click("#btn-auto-calibrate")
                page.wait_for_timeout(300)
                self.assertTrue(page.locator("#calib-progress-wrap").is_visible())
                # Wait for 5s calibration to finish
                page.wait_for_timeout(5200)
                notice = page.locator("#notice-text").inner_text()
                self.assertIn("Calibration complete", notice)

                # Verify diff badge updated after calibration
                diff_badge = page.locator("#diff-badge").inner_text()
                self.assertIn("vs default", diff_badge)

                # Switch to Diff tab and back to YAML tab
                page.click("#tab-diff")
                page.wait_for_timeout(120)
                diff_html = page.locator("#code-viewer").inner_html()
                self.assertIn("diff-add", diff_html)
                page.click("#tab-yaml")

                # 3. Test Baud Rate selector (256000 default -> 115200 -> 9600 -> 256000)
                self.assertEqual(page.locator("#baud-select").input_value(), "256000")
                self.assertIn("256000 bps (8N1)", page.locator("#proto-rate").inner_text())
                page.select_option("#baud-select", "115200")
                page.wait_for_timeout(120)
                self.assertIn("115200 bps (8N1)", page.locator("#proto-rate").inner_text())
                self.assertIn("baud_rate: 115200", page.locator("#code-viewer").inner_text())
                page.select_option("#baud-select", "9600")
                page.wait_for_timeout(120)
                self.assertIn("9600 bps (8N1)", page.locator("#proto-rate").inner_text())
                self.assertIn("baud_rate: 9600", page.locator("#code-viewer").inner_text())
                page.select_option("#baud-select", "256000")
                page.wait_for_timeout(100)

                # 4. Test LD2450 Multi-Zone mode toggle
                page.click("#btn-mode-ld2450")
                page.wait_for_timeout(250)
                self.assertTrue(page.locator("#panel-zones").is_visible())
                yaml_text = page.locator("#code-viewer").inner_text()
                self.assertIn("ld2450:", yaml_text)
                self.assertIn("zone_1:", yaml_text)

                # 4. Also verify single-file dist/mmwave-studio.html boots cleanly with 0 errors
                page.goto(f"http://127.0.0.1:{port}/dist/mmwave-studio.html", wait_until="networkidle")
                page.wait_for_timeout(350)
                self.assertIn("F4 F3 F2 F1", page.locator("#proto-hex").inner_text())

                browser.close()

                self.assertEqual(console_errors, [], f"Console errors encountered: {console_errors}")
                self.assertEqual(page_errors, [], f"Page errors encountered: {page_errors}")
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    unittest.main(verbosity=2)
