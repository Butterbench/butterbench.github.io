# mmWaveStudio V1

Zero-CDN, 100% browser-based visual **ESPHome HLK-LD2410 & HLK-LD2450 24 GHz mmWave Radar Zone Calibrator & Blueprint Generator**.

## Highlights

- **100% Standalone & Zero Dependencies:** Pure vanilla HTML/CSS/JS + Python stdlib tooling. No external CDNs, no npm packages, no cloud telemetry, no secrets/PII.
- **Real Binary UART Protocol Parser (`ld2410_proto.js`):**
  - Full Hi-Link **HLK-LD2410** binary stream parser (`F4 F3 F2 F1 ... F8 F7 F6 F5`), supporting both Normal Target (`0x02`) and Engineering Mode (`0x01`) frames (moving/still distances, energies, detection distance, 9-gate `g0..g8` moving & still energies, and optional LD2410B/C light/OUT bytes).
  - Full Hi-Link **HLK-LD2450** 30-byte multi-target stream parser (`AA FF 03 00 ... 55 CC`) with sign-magnitude X/Y/speed decoding.
  - Built-in **WebSerial** helper (`navigator.serial` @ `256000`, `115200` or `9600 bps`; sends Enable Config → Enable Engineering Mode → End Config and checks each reply) with fallback to the Interactive Simulator when unsupported or disconnected.
  - **Browser:** a real sensor needs a browser with Web Serial (desktop Chrome or Edge), and the page must come from HTTPS or `localhost`. Without it only the simulator works.
  - **The tool never writes thresholds to the sensor.** It exports YAML; ESPHome writes them when you press the Apply button.
  - **Not yet tried with a physical sensor.** The parser is tested with the byte examples from the Hi-Link documents.
- **60 FPS Polar Radar & Interactive Simulator (`radar_canvas.js`):**
  - Dark-mode polar radar (`0..6.75 m`, `±60°` FOV, concentric `0.75 m` LD2410 gate rings `g0..g8`, sweeping scan line, glowing live target + trail).
  - Drag a virtual person inside/outside the FOV, switch postures (`Walking`, `Sitting Still`, `Left Room`), and toggle realistic interference sources (**Ceiling Fan / AC Draft** in `g3–g4`, **Sleeping Pet / Curtain Sway** in `g5`) to visualize false triggers immediately.
  - Switch to **LD2450 Multi-Zone Mode** to drag & resize up to **3 rectangular detection zones + 1 exclusion zone** alongside 3 simultaneous X/Y targets.
- **Interactive 9-Gate Threshold Equalizer & Auto-Calibrate:**
  - Drag orange (moving) and cyan (still) dashed threshold bars directly over live blue/emerald energy bars for `g0..g8`.
  - Click **Auto-Calibrate Empty Room** to record the peak energy per gate and set each threshold `+10..+20` above it. The simulator run takes 5 seconds. With a real sensor you get 15 seconds to leave the room, then it measures for 30 seconds; without enough engineering frames it changes nothing.
  - Limits: a person or fan during the measurement raises the thresholds, and a raised gate detects people less well. Gates are assumed to be 0.75 m; the LD2410C's 0.2 m setting is not supported.
- **Clean ESPHome YAML Blueprint Exporter (`yaml_exporter.js`):**
  - Live syntax-highlighted ESPHome YAML (`ld2410:` or `ld2450:`, `uart:`, `binary_sensor:`, `sensor:`, `number:`, and a 1-click `Apply Calibrated` template button), live **Diff vs Default**, **Copy YAML**, and **Download `.yaml`**.

## Quick Start

Serve locally on `127.0.0.1:8812`:

```bash
python3 serve.py
```

Build the zero-dependency single-file HTML bundle (`dist/mmwave-studio.html`):

```bash
python3 build_singlefile.py
```

Run unit tests, security/zero-CDN checks, bundle verification, and Playwright headless E2E test (also regenerates `screenshots/01-mmwave-studio.png`):

```bash
python3 test_mmwave_studio.py
node --test test_ld2410_proto.js
node --test test_yaml_exporter.js
python3 pro/test_pack_audit.py
```
