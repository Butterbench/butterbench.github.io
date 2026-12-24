# Floorplan2Twin Pro by Butterbench — 60-Second Quickstart

**Floorplan2Twin Pro by Butterbench** is free under the MIT licence (`LICENSE-MIT.txt`). Everything in this ZIP runs **100% locally and offline** in your browser — zero cloud accounts, zero external CDNs, zero telemetry, and zero subscriptions.

---

## What's Inside This Pack

- **Pro Studio (`floorplan2twin-pro-studio.html`)** — Single-file offline 2D + 3D digital twin studio with all 12 architectural starter blueprints preloaded in the preset dropdown.
- **`blueprints/` (12 `.f2t.json` Starter Homes)** — Ready-to-edit metric blueprints covering split-level lofts, micro-studios, two-story townhouses, double-height duplexes, bungalows, L-shaped ranches, penthouses, maker workshops, podcast/dev suites, high-ceiling European Altbau flats, U-shaped courtyard villas, and off-grid timber cabins.
- **`samples/ha-states-sample.json`** — Sample Home Assistant `/api/states` payload (42 fictional entities) to test the **HA Auto-Mapper** in 5 seconds without connecting a live server.
- **`samples/ha-history-24h-sample.json`** — Sample 24-hour Home Assistant Recorder history (24 entity series × 96 15-minute intervals) to test the **24h Thermal & Occupancy Timeline Scrubber** immediately.

---

## 1. Open Offline in 10 Seconds (`file://`)

1. Unzip the downloaded archive anywhere on your computer (Windows, macOS, or Linux).
2. Double-click the standalone Pro Studio `.html` file — it opens directly in Chrome, Edge, Firefox, or Safari over `file://` with zero install steps.

---

## 2. Load or Import Any of the 12 Architectural Blueprints

- **Instant Preset Switch:** Open the **Preset** dropdown in the top toolbar to switch between all 12 Pro architectural homes immediately.
- **Manual JSON Import:** Click **Import / Export → Import `.f2t.json`** (or drag-and-drop any file from `blueprints/` onto the studio) to load a clean copy of any starter blueprint.
- **Customize to Your Real Home:**
  - Drag any room corner vertex in the 2D canvas to resize rooms in true meters (`0.1 m` snap; hold `Alt` for freehand).
  - Select any room to adjust `floor_z` (split-levels or upper floors) and `wall_h` (e.g., `3.4 m` Altbau ceilings or `5.4 m` double-height atriums).
  - Drop a local PNG/JPG floorplan image under the 2D canvas, click two points of known length, and trace directly over your real layout.

---

## 3. Bind Entities in 5 Seconds with the HA Auto-Mapper

1. Open the **HA Auto-Mapper** panel in the Studio.
2. **Test immediately offline:** Load `samples/ha-states-sample.json` to see how lights, thermostats (`climate.*`), temperature sensors (`sensor.*_temp`), mmWave presence radars (`binary_sensor.*_radar`), door contacts, and smart speakers (`media_player.*`) automatically match to rooms by English room name.
3. **Use with your real Home Assistant:**
   - Either connect live via **HA Live** using your LAN WebSocket URL (`ws://homeassistant.local:8123`) + Long-Lived Access Token (stored strictly in your browser's `localStorage`, **Read-Only** by default), OR
   - Save your states with `curl -H "Authorization: Bearer YOUR_TOKEN" http://homeassistant.local:8123/api/states > states.json` and drop the file into the Auto-Mapper. Check the suggestions before you click **Apply**.
4. Review the suggested room-to-entity bindings and click **Apply**.

---

## 4. Test the 24-Hour Timeline Scrubber (Thermal + Lighting + Radar Replay)

1. Switch the 3D viewport to the **Thermal** or **Fleet** X-Ray lens (keys `2` or `4`).
2. Open the **24h Timeline** bar and load `samples/ha-history-24h-sample.json` (or your own Home Assistant `/api/history/period` JSON export).
3. Drag the timeline scrubber from `00:00` to `23:45` (or hit **Play**) to watch:
   - Nighttime heating setbacks, morning bathroom warm-ups, afternoon office activity, and evening living/kitchen thermal waves.
   - Lights and LD2410/LD2450 mmWave occupancy zones lighting up across the day.

---

## 5. Export a Wall-Tablet Kiosk Dashboard for Home Assistant

1. Click **Export** in the top toolbar and choose **Single-File 3D HA Dashboard (`.html`)** (enable **Kiosk / Wall-Tablet Mode** if you want a clean, touch-friendly frameless HUD for wall tablets like Fully Kiosk Browser or WallPanel).
2. Download the self-contained `.html` file (zero external CDNs, pure HTML5 Canvas — no WebGL needed; the frame rate depends on the tablet).
3. Copy the `.html` file into your Home Assistant `/config/www/` directory (e.g., `/config/www/my-home-twin.html`). If you had to create the `www` folder, restart Home Assistant once. Files in `www` can be opened without a login by anyone who knows the address, so do not use your street or name in the file name.
4. Add an iframe card to any Lovelace dashboard:

```yaml
type: iframe
title: 3D Smart Home Twin
url: /local/my-home-twin.html
aspect_ratio: 62%
grid_options:
  columns: full
  rows: 8
```

5. Open the card on your tablet, tap **HA Live**, enter your LAN WebSocket URL + Long-Lived Access Token, and leave **"Allow control"** unchecked if you want a safe read-only wall display (or enable it to tap 3D rooms to toggle lights). If you open Home Assistant over https, enter its https address, not `ws://`.

---

## Privacy & Security Guarantee

- **100% Local Execution:** All 2D editing, 3D rendering, entity auto-mapping, timeline replay, and HTML exporting happen locally inside your browser.
- **No External Network Requests:** Zero analytics, zero license phone-home checks, zero external font/script CDNs.
- **Direct LAN WebSocket Only:** When you enable Live HA mode, your browser talks directly to your own Home Assistant server. Your token stays in browser `localStorage` on your device.
