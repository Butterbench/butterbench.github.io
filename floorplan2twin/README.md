# Floorplan2Twin V1

**Turn any 2D floorplan into a live, smooth 3D Isometric Smart Home Digital Twin — and export it as a single ~115 KB, zero-CDN HTML dashboard for Home Assistant.**

No cloud accounts. No npm build chain. No external CDNs. No Three.js megabyte bundles. Just pure browser HTML/CSS/Canvas + direct LAN Home Assistant WebSocket.

---

## Highlights

- **Split 2D + 3D Studio** — Draw metric rooms, drag vertices, adjust split-level floor elevations (`floor_z`), and watch the 3D isometric twin update instantaneously.
- **Floorplan Underlay & 2-Click Metric Calibration** — Drop any local PNG/JPG floorplan image underneath the 2D canvas, adjust opacity, click two points of known distance (e.g., a 4.2 m wall), and trace in true meters.
- **Live Virtual Walk + mmWave Radar Detection** — Drag the glowing `YOU` marker on the 2D floorplan and watch the 3D mmWave radar cone light up crimson in real time when you step into its FOV.
- **4 X-Ray Lenses** — Switch instantly between **Architecture**, **Thermal** (with `-6°C .. +6°C` cold-snap/warmth simulator), **Acoustic** (room-to-room spill arcs + Studio Music toggle), and **Fleet** (radars, speakers, sensors).
- **Dark Architectural & Blueprint Light Themes** — Toggle on the fly in both the Studio and exported dashboards.
- **Privacy-First Home Assistant WebSocket** — Strictly **Read-Only** by default (opt-in control toggle), Long-Lived Access Token stored only in your browser's `localStorage`, connecting directly over your LAN.
- **Single-File 3D Dashboard Exporter** — Export a lightweight, zero-CDN `.html` viewer (zero editor bloat) ready for Home Assistant `/config/www/`.

---

## 60-Second Quick Start

### 1. Run the Studio Locally

```bash
cd floorplan2twin
python3 serve.py
```

Open **[http://127.0.0.1:8810](http://127.0.0.1:8810)** in your browser.
*(Pass `--port 8820` to use a different local port. Bound strictly to `127.0.0.1` with a CSP header blocking external HTTP/HTTPS origins.)*

### 2. Build a Single-File Offline Studio Bundle (Optional)

```bash
python3 build_singlefile.py
```

Outputs `dist/floorplan2twin-studio.html` — a completely self-contained studio you can open directly from disk (`file://`) or share as a single file.

---

## 60-Second Home Assistant Setup

1. Pick a starter home preset (or trace your own floorplan) and bind your HA entities (`light.*`, `climate.*`, `sensor.*`, `binary_sensor.*`) in the **Room / Device** inspector.
2. Click **Export** in the top bar → **Single-File 3D HA Dashboard (`.html`)** → **Download `my-twin.html`**.
3. Copy `my-twin.html` into your Home Assistant `/config/www/` folder.
4. Add a Lovelace card using the 8-line YAML from the **HA Lovelace Panel YAML** tab:

```yaml
type: iframe
title: 3D Smart Home Twin
url: /local/my-twin.html
aspect_ratio: 62%
grid_options:
  columns: full
  rows: 8
```

5. Open your dashboard, click **HA Live** inside the 3D viewer, enter your LAN WebSocket URL (`ws://homeassistant.local:8123`) and Long-Lived Access Token, and connect.

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `V` | Select / Move Virtual Person |
| `R` | Draw Room Polygon (`Enter` or double-click to finish, `Backspace` undo vertex) |
| `M` | Place & Aim mmWave Radar |
| `S` | Place Smart Speaker |
| `F` | Place Furniture Prop |
| `1` – `4` | Switch X-Ray Lens (`1` Architecture, `2` Thermal, `3` Acoustic, `4` Fleet) |
| `Ctrl+Z` / `Cmd+Z` | Undo last 2D geometry edit (30-step stack) |
| `Delete` / `Backspace` | Delete selected room, device, or prop |
| `Space` + Drag | Pan 2D floorplan canvas (or drag empty space / middle-click) |
| `Alt` + Drag | Temporarily bypass `0.1 m` grid snap |
| `Escape` | Cancel active drawing / close modal |

---

## Architecture

All modules share the `window.F2T` namespace with zero build step and zero external dependencies:

- `index.html` + `style.css` — Dark Architectural & Blueprint Light Studio UI
- `presets.js` — Starter home presets, polygon area helper, and demo state factory
- `editor2d.js` — 2D metric canvas editor, image underlay + calibration, draggable virtual person, 30-step undo
- `renderer3d.js` — smooth isometric 3D canvas engine with 4 X-Ray lenses & room picking
- `ha_connector.js` — Interactive simulator + Read-Only-by-default Home Assistant WebSocket client
- `exporter.js` — Standalone ~115 KB HTML dashboard generator, Lovelace YAML generator, `.f2t.json` import/export
- `build_singlefile.py` — Zero-dep Python bundler producing `dist/floorplan2twin-studio.html`
- `serve.py` — Local-only `127.0.0.1` preview server with strict CSP headers
