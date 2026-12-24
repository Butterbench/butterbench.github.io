# mmWaveStudio Pro V1 — by Butterbench

**Local-first smart-home tools that run smooth.**

> **Not yet tried with a physical sensor.** The presets are suggested starting values, not measured in real rooms. Please check them in your room before you rely on them.

This free offline pack contains everything you need to calibrate Hi-Link **HLK-LD2410** and **HLK-LD2450** 24 GHz mmWave presence sensors and create ESPHome configurations for them.

---

## What's Inside This ZIP

- `mmwave-studio.html` — Complete standalone, zero-CDN offline studio (double-click to open; no web server or internet connection required; a real sensor needs a browser with Web Serial, such as desktop Chrome or Edge).
- `presets/` — **10 ESPHome room starting points** (suggested values, not measured in real rooms; they pass `esphome config`, but need your own `wifi:`, `api:` and `ota:` blocks):
  - **6× HLK-LD2410 (9-Gate Threshold Blueprints):**
    1. `01-bedroom-still-sleep-ld2410.yaml` — Meant to notice a still sleeper and to ignore the hallway and doorway.
    2. `02-bathroom-steam-fan-filter-ld2410.yaml` — Meant to ignore fan vibration & curtain sway; 45 s hold.
    3. `03-living-room-ceiling-fan-ld2410.yaml` — Raises g3–g4; meant to ignore the fan but still see the couch.
    4. `04-home-office-desk-lock-ld2410.yaml` — Meant to keep lights on while you sit still, and to ignore the doorway.
    5. `05-hallway-instant-entry-ld2410.yaml` — Low move thresholds, 3 s timeout; meant to ignore the adjacent room.
    6. `06-kitchen-counter-pet-filter-ld2410.yaml` — Meant to ignore floor-level pets and the fridge while noticing people at the counter.
  - **4× HLK-LD2450 (3-Zone Multi-Target + Exclusion Blueprints):**
    7. `07-living-room-3zone-couch-tv-door-ld2450.yaml` — Couch, TV Console, and Entry Doorway zones + Ceiling Fan exclusion mask.
    8. `08-master-bedroom-dual-side-bed-ld2450.yaml` — Left Bed, Right Bed, and Doorway Entry zones + Closet/Hallway exclusion mask.
    9. `09-open-studio-desk-bed-kitchen-ld2450.yaml` — Open-plan Desk, Bed, and Kitchenette zones + Window Curtain/HVAC exclusion mask.
    10. `10-garage-workshop-bay-ld2450.yaml` — Workbench, EV/Tool Bay, and Side Door zones + Overhead Garage Door Track exclusion mask.
- `README-PRO.md` — This 60-second ESPHome flash & calibration guide.
- `LICENSE-MIT.txt` — MIT licence for everything in this ZIP.

---

## 60-Second ESPHome Flash Guide

### 1. Wire Your Sensor (3.3 V / 5 V Logic Check)
> **Important:** HLK-LD2410 and HLK-LD2450 require **5 V on VCC**, while their **TX/RX UART pins are 3.3 V logic** (directly safe for ESP32 / ESP32-S3 / ESP32-C3). Cross **Sensor TX → ESP RX** and **Sensor RX → ESP TX**.

| Board Preset | ESPHome `board:` | ESP TX Pin (to Sensor RX) | ESP RX Pin (to Sensor TX) |
| --- | --- | --- | --- |
| ESP32 DevKit | `esp32dev` | `GPIO17` | `GPIO16` |
| ESP32-S3 | `esp32-s3-devkitc-1` | `GPIO43` | `GPIO44` |
| ESP32-C3 | `esp32-c3-devkitm-1` | `GPIO21` | `GPIO20` |

### 2. Pick Your Baud Rate
- Factory Hi-Link LD2410 and LD2450 modules ship at **`256000` bps (8N1)**.
- Some pre-flashed or older LD2410 boards use **`115200` bps** (or **`9600` bps** for legacy serial bridges).
- In `mmwave-studio.html`, select `256000`, `115200`, or `9600` next to the Board dropdown — both WebSerial and the generated `uart: baud_rate:` update automatically.

### 3. Flash a Room Blueprint
1. Copy the matching YAML from `presets/` into your ESPHome configuration folder (or paste the `uart:`, `ld2410:`/`ld2450:`, `binary_sensor:`, `sensor:`, `number:`, and `button:` blocks into your existing device YAML that already contains your `wifi:`, `api:`, and `ota:` sections).
2. Flash the ESP32 from ESPHome Dashboard or CLI (`esphome run your_room.yaml`).
3. Open the device in Home Assistant and press its **"Apply Suggested …"** button once. This overwrites the values stored in the sensor's non-volatile memory.

### 4. Fine-Tune Live in Your Browser (Optional)
1. Double-click `mmwave-studio.html` in Chrome or Edge.
2. Click **Connect WebSerial** (or test changes first in the built-in 60 FPS room simulator).
3. Click **Auto-Calibrate Empty Room** and leave the room within 15 seconds. mmWaveStudio then records the peak energy in g0–g8 for 30 seconds and sets each threshold `+10` to `+20` above it. Repeat it once to check that nobody moved.
4. Click **Diff vs Default** to review exact changes, then **Copy YAML** or **Download .yaml**. The browser does not write to the sensor.

---

## Privacy & Offline Guarantee

- **100% Offline:** Zero external CDNs, zero remote fonts, zero telemetry, zero DRM phone-home.
- **Zero Secrets Embedded:** Every YAML blueprint is completely free of Wi-Fi passwords, API keys, LAN IPs, or personal identifiers.
