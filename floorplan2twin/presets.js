/* Floorplan2Twin V1 — Fictional Home Presets & Demo State Helpers
 * Zero external dependencies. Exposes helpers & PRESETS on window.F2T.
 * 100% fictional geometry, entity IDs, and demo telemetry.
 */
(function (F2T) {
  "use strict";

  /**
   * Deep clone a Floorplan2Twin project object.
   * @param {object} proj
   * @returns {object}
   */
  function cloneProject(proj) {
    if (!proj) return null;
    return JSON.parse(JSON.stringify(proj));
  }

  /**
   * Compute polygon area in square meters using the shoelace formula.
   * @param {Array<[number, number]>} poly
   * @returns {number}
   */
  function computeArea(poly) {
    if (!Array.isArray(poly) || poly.length < 3) return 0;
    let sum = 0;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      sum += a[0] * b[1] - b[0] * a[1];
    }
    return Math.abs(sum) * 0.5;
  }

  /**
   * Point-in-polygon check (2D ray-casting) in world meters.
   * @param {number} px
   * @param {number} py
   * @param {Array<[number, number]>} poly
   * @returns {boolean}
   */
  function pointInPolygon2D(px, py, poly) {
    if (!Array.isArray(poly) || poly.length < 3) return false;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1];
      const xj = poly[j][0], yj = poly[j][1];
      const intersect = ((yi > py) !== (yj > py)) &&
        (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  /**
   * Evaluate whether a virtual person is inside a mmWave radar device's FOV cone.
   * Shared by presets.js (initial state) and ha_connector.js (live updates).
   * @param {object} dev - Radar device { x, y, z, yaw_deg, range_m, fov_deg }
   * @param {object} person - { active, x, y, z }
   * @returns {{ detected: boolean, distance_m: number }}
   */
  function evaluateRadar(dev, person) {
    if (!dev || !person || !person.active) {
      return { detected: false, distance_m: 0 };
    }
    const dx = person.x - dev.x;
    const dy = person.y - dev.y;
    const dist = Math.hypot(dx, dy);
    const range = Number(dev.range_m) > 0 ? Number(dev.range_m) : 3.8;
    const fov = Number(dev.fov_deg) > 0 ? Number(dev.fov_deg) : 60;
    const yaw = Number(dev.yaw_deg) || 0;

    // Elevation check: person torso is roughly person.z + 0.9 m.
    // Allows split-level detection (e.g. -0.6m vs 1.45m -> diff 1.15m)
    // while preventing false cross-story detection on 2-story homes (2.9m separation).
    const devZ = dev.z != null ? Number(dev.z) : 1.4;
    const personTorsoZ = (person.z != null ? Number(person.z) : 0) + 0.9;
    if (Math.abs(personTorsoZ - devZ) > 1.65) {
      return { detected: false, distance_m: Number(dist.toFixed(2)) };
    }

    if (dist > range) {
      return { detected: false, distance_m: Number(dist.toFixed(2)) };
    }

    if (dist < 0.25) {
      return { detected: true, distance_m: Number(dist.toFixed(2)) };
    }

    const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
    const diff = ((angleDeg - yaw + 540) % 360) - 180;
    const detected = Math.abs(diff) <= fov * 0.5;
    return { detected: detected, distance_m: Number(dist.toFixed(2)) };
  }

  /**
   * 3 Rich Fictional Starter Homes (100% synthetic, zero PII / real geometry)
   */
  const PRESETS = [
    // =========================================================================
    // 1. HERO PRESET: Nordic Split-Level Loft (7 rooms, sunken -0.6m studio)
    // =========================================================================
    {
      id: "nordic-loft",
      version: 1,
      name: "Nordic Split-Level Loft",
      subtitle: "Fictional demo home · 7 rooms · split-level (-0.6 m)",
      units: "m",
      rooms: [
        {
          id: "living",
          name: "Living Studio",
          kind: "living",
          floor_z: -0.6,
          wall_h: 3.1,
          color: "#38bdf8",
          poly: [[0, 0], [5.2, 0], [5.2, 4.4], [0, 4.4]],
          entities: {
            light: "light.living",
            climate: "climate.living",
            temp: "sensor.living_temp"
          }
        },
        {
          id: "hallway",
          name: "Central Hallway",
          kind: "hallway",
          floor_z: 0.0,
          wall_h: 2.5,
          color: "#818cf8",
          poly: [[7.4, 0], [8.8, 0], [8.8, 4.4], [5.2, 4.4], [5.2, 1.8], [7.4, 1.8]],
          entities: {
            light: "light.hallway",
            climate: "climate.hallway",
            temp: "sensor.hallway_temp"
          }
        },
        {
          id: "dining",
          name: "Dining Alcove",
          kind: "dining",
          floor_z: 0.0,
          wall_h: 2.5,
          color: "#34d399",
          poly: [[5.2, 4.4], [8.8, 4.4], [8.8, 7.2], [5.2, 7.2]],
          entities: {
            light: "light.dining",
            climate: "climate.dining",
            temp: "sensor.dining_temp"
          }
        },
        {
          id: "kitchen",
          name: "Open Kitchen",
          kind: "kitchen",
          floor_z: 0.0,
          wall_h: 2.5,
          color: "#2dd4bf",
          poly: [[8.8, 4.4], [12.0, 4.4], [12.0, 7.2], [8.8, 7.2]],
          entities: {
            light: "light.kitchen",
            climate: "climate.kitchen",
            temp: "sensor.kitchen_temp"
          }
        },
        {
          id: "bedroom",
          name: "Primary Bedroom",
          kind: "bedroom",
          floor_z: 0.0,
          wall_h: 2.5,
          color: "#a78bfa",
          poly: [[8.8, 0], [12.0, 0], [12.0, 4.4], [8.8, 4.4]],
          entities: {
            light: "light.bedroom",
            climate: "climate.bedroom",
            temp: "sensor.bedroom_temp"
          }
        },
        {
          id: "office",
          name: "Home Office",
          kind: "office",
          floor_z: 0.0,
          wall_h: 2.5,
          color: "#60a5fa",
          poly: [[0, 4.4], [5.2, 4.4], [5.2, 7.2], [0, 7.2]],
          entities: {
            light: "light.office",
            climate: "climate.office",
            temp: "sensor.office_temp"
          }
        },
        {
          id: "bath",
          name: "Nordic Bath",
          kind: "bath",
          floor_z: 0.0,
          wall_h: 2.5,
          color: "#0ea5e9",
          poly: [[5.2, 0], [7.4, 0], [7.4, 1.8], [5.2, 1.8]],
          entities: {
            light: "light.bath",
            climate: "climate.bath",
            temp: "sensor.bath_temp"
          }
        }
      ],
      props: [
        // 4 split-level oak stairs climbing from Living (-0.6m) to Hallway (0.0m)
        { id: "stair_1", kind: "stair", label: "Step 1", x: 4.40, y: 2.15, z: -0.60, w: 0.20, d: 1.55, h: 0.15, color: "#a78bfa" },
        { id: "stair_2", kind: "stair", label: "Step 2", x: 4.60, y: 2.15, z: -0.60, w: 0.20, d: 1.55, h: 0.30, color: "#a78bfa" },
        { id: "stair_3", kind: "stair", label: "Step 3", x: 4.80, y: 2.15, z: -0.60, w: 0.20, d: 1.55, h: 0.45, color: "#a78bfa" },
        { id: "stair_4", kind: "stair", label: "Step 4", x: 5.00, y: 2.15, z: -0.60, w: 0.20, d: 1.55, h: 0.60, color: "#a78bfa" },

        // Sunken Living Studio furniture
        { id: "sofa_main", kind: "furniture", label: "Modular Sofa", x: 0.45, y: 0.65, z: -0.60, w: 2.45, d: 0.92, h: 0.78, color: "#475569" },
        { id: "sofa_chaise", kind: "furniture", label: "Sofa Chaise", x: 0.45, y: 1.57, z: -0.60, w: 0.95, d: 1.05, h: 0.50, color: "#475569" },
        { id: "coffee_table", kind: "furniture", label: "Oak Coffee Table", x: 1.70, y: 1.95, z: -0.60, w: 1.25, d: 0.70, h: 0.40, color: "#b45309" },
        { id: "media_console", kind: "furniture", label: "Media Console", x: 0.75, y: 3.78, z: -0.60, w: 2.40, d: 0.44, h: 0.54, color: "#64748b" },
        { id: "accent_chair", kind: "furniture", label: "Lounge Chair", x: 3.30, y: 0.80, z: -0.60, w: 0.82, d: 0.82, h: 0.76, color: "#d97706" },
        { id: "win_living", kind: "window", label: "South Panorama", x: 0.75, y: 0.0, z: -0.10, w: 3.50, d: 0.12, h: 1.95, color: "#38bdf8" },

        // Hallway & Entry
        { id: "entry_bench", kind: "furniture", label: "Entry Bench", x: 5.55, y: 3.85, z: 0.0, w: 1.30, d: 0.42, h: 0.48, color: "#b45309" },
        { id: "front_door", kind: "door", label: "Front Door", x: 7.62, y: 0.0, z: 0.0, w: 0.96, d: 0.14, h: 2.15, color: "#f59e0b" },

        // Dining Alcove
        { id: "dining_table", kind: "furniture", label: "Nordic Dining Table", x: 6.00, y: 5.15, z: 0.0, w: 2.00, d: 1.00, h: 0.76, color: "#b45309" },
        { id: "sideboard", kind: "furniture", label: "Credenza", x: 5.50, y: 6.66, z: 0.0, w: 1.80, d: 0.42, h: 0.84, color: "#64748b" },

        // Open Kitchen
        { id: "kitchen_north", kind: "furniture", label: "Kitchen Counter", x: 9.00, y: 6.46, z: 0.0, w: 2.85, d: 0.64, h: 0.90, color: "#334155" },
        { id: "kitchen_east", kind: "furniture", label: "Appliance Wall", x: 11.24, y: 4.82, z: 0.0, w: 0.64, d: 1.64, h: 0.90, color: "#334155" },
        { id: "kitchen_island", kind: "furniture", label: "Kitchen Island", x: 9.15, y: 4.95, z: 0.0, w: 1.55, d: 0.76, h: 0.92, color: "#475569" },
        { id: "win_kitchen", kind: "window", label: "Kitchen Window", x: 9.45, y: 7.08, z: 0.95, w: 1.85, d: 0.12, h: 1.15, color: "#38bdf8" },

        // Primary Bedroom
        { id: "bed_queen", kind: "furniture", label: "Queen Platform Bed", x: 9.65, y: 1.20, z: 0.0, w: 2.10, d: 1.75, h: 0.56, color: "#6366f1" },
        { id: "wardrobe", kind: "furniture", label: "Built-in Wardrobe", x: 9.05, y: 3.70, z: 0.0, w: 2.40, d: 0.58, h: 2.10, color: "#475569" },
        { id: "nightstand", kind: "furniture", label: "Nightstand", x: 11.15, y: 0.50, z: 0.0, w: 0.52, d: 0.45, h: 0.50, color: "#b45309" },
        { id: "win_bedroom", kind: "window", label: "East Window", x: 11.88, y: 1.35, z: 0.75, w: 0.12, d: 1.65, h: 1.35, color: "#38bdf8" },

        // Home Office
        { id: "standing_desk", kind: "furniture", label: "Standing Desk", x: 0.65, y: 5.95, z: 0.0, w: 1.80, d: 0.80, h: 0.76, color: "#b45309" },
        { id: "office_chair", kind: "furniture", label: "Task Chair", x: 1.25, y: 5.20, z: 0.0, w: 0.62, d: 0.62, h: 0.92, color: "#334155" },
        { id: "bookshelf", kind: "furniture", label: "Oak Bookshelf", x: 3.15, y: 6.66, z: 0.0, w: 1.65, d: 0.38, h: 1.90, color: "#64748b" },
        { id: "win_office", kind: "window", label: "Office Window", x: 0.80, y: 7.08, z: 0.80, w: 1.90, d: 0.12, h: 1.30, color: "#38bdf8" },

        // Nordic Bath
        { id: "bath_tub", kind: "furniture", label: "Soaking Tub", x: 5.34, y: 0.14, z: 0.0, w: 1.45, d: 0.74, h: 0.56, color: "#0284c7" },
        { id: "bath_vanity", kind: "furniture", label: "Vanity Sink", x: 5.45, y: 1.22, z: 0.0, w: 1.12, d: 0.46, h: 0.84, color: "#64748b" }
      ],
      devices: [
        // LD2410 mmWave radar mounted on east hallway wall scanning west toward stairs
        {
          id: "dev_radar_hall",
          kind: "radar",
          label: "Hallway LD2410 mmWave",
          room: "hallway",
          x: 8.55,
          y: 2.95,
          z: 1.45,
          yaw_deg: 180,
          range_m: 3.7,
          fov_deg: 64,
          entity: "binary_sensor.hallway_radar"
        },
        // Front door contact sensor
        {
          id: "dev_front_door",
          kind: "sensor",
          label: "Front Door Contact",
          room: "hallway",
          x: 8.10,
          y: 0.18,
          z: 1.15,
          entity: "binary_sensor.front_door"
        },
        // 3 Voice Speakers
        {
          id: "dev_spk_living",
          kind: "speaker",
          label: "Living Studio Speaker",
          room: "living",
          x: 2.75,
          y: 3.92,
          z: 0.10,
          entity: "media_player.living_speaker"
        },
        {
          id: "dev_spk_kitchen",
          kind: "speaker",
          label: "Kitchen Voice Pod",
          room: "kitchen",
          x: 10.65,
          y: 6.72,
          z: 1.05,
          entity: "media_player.kitchen_speaker"
        },
        {
          id: "dev_spk_bedroom",
          kind: "speaker",
          label: "Bedroom Smart Speaker",
          room: "bedroom",
          x: 11.40,
          y: 0.72,
          z: 0.65,
          entity: "media_player.bedroom_speaker"
        },
        // Smart Lights
        {
          id: "dev_light_living",
          kind: "light",
          label: "Studio Pendant",
          room: "living",
          x: 2.40,
          y: 2.20,
          z: 2.20,
          entity: "light.living"
        },
        {
          id: "dev_light_hallway",
          kind: "light",
          label: "Hallway Spots",
          room: "hallway",
          x: 7.00,
          y: 3.10,
          z: 2.35,
          entity: "light.hallway"
        },
        {
          id: "dev_light_dining",
          kind: "light",
          label: "Dining Linear Lamp",
          room: "dining",
          x: 7.00,
          y: 5.65,
          z: 2.15,
          entity: "light.dining"
        },
        {
          id: "dev_light_kitchen",
          kind: "light",
          label: "Kitchen Island LED",
          room: "kitchen",
          x: 9.95,
          y: 5.35,
          z: 2.35,
          entity: "light.kitchen"
        },
        {
          id: "dev_light_office",
          kind: "light",
          label: "Desk Lightbar",
          room: "office",
          x: 1.65,
          y: 6.15,
          z: 1.85,
          entity: "light.office"
        },
        {
          id: "dev_light_bedroom",
          kind: "light",
          label: "Bedroom Halo",
          room: "bedroom",
          x: 10.45,
          y: 2.10,
          z: 2.35,
          entity: "light.bedroom"
        },
        // Smart Radiator Thermostats
        {
          id: "dev_trv_living",
          kind: "thermostat",
          label: "Living Radiator TRV",
          room: "living",
          x: 2.50,
          y: 0.20,
          z: -0.10,
          entity: "climate.living"
        },
        {
          id: "dev_trv_office",
          kind: "thermostat",
          label: "Office Radiator TRV",
          room: "office",
          x: 1.75,
          y: 6.95,
          z: 0.55,
          entity: "climate.office"
        },
        {
          id: "dev_trv_bedroom",
          kind: "thermostat",
          label: "Bedroom TRV",
          room: "bedroom",
          x: 11.75,
          y: 2.15,
          z: 0.55,
          entity: "climate.bedroom"
        },
        {
          id: "dev_trv_kitchen",
          kind: "thermostat",
          label: "Kitchen TRV",
          room: "kitchen",
          x: 10.35,
          y: 6.95,
          z: 0.65,
          entity: "climate.kitchen"
        },
        // Smart Washer in Bath
        {
          id: "dev_washer",
          kind: "washer",
          label: "Heat-Pump Washer",
          room: "bath",
          x: 6.95,
          y: 0.50,
          z: 0.55,
          entity: "sensor.washer_power"
        }
      ],
      acoustics: [
        { from: "living", to: "hallway", label: "Open stairs" },
        { from: "hallway", to: "dining", label: "Open archway" },
        { from: "dining", to: "kitchen", label: "Island pass-through" },
        { from: "living", to: "dining", label: "Split-level acoustic spine" },
        { from: "hallway", to: "office", label: "Glass door bleed" }
      ]
    },

    // =========================================================================
    // 2. COMPACT SMART STUDIO (4 rooms, clean single-level modern apartment)
    // =========================================================================
    {
      id: "compact-studio",
      version: 1,
      name: "Compact Smart Studio",
      subtitle: "Fictional demo home · 4 rooms · single-level studio",
      units: "m",
      rooms: [
        {
          id: "living",
          name: "Living & Kitchen",
          kind: "living",
          floor_z: 0.0,
          wall_h: 2.6,
          color: "#38bdf8",
          poly: [[0, 0], [5.4, 0], [5.4, 5.8], [0, 5.8]],
          entities: {
            light: "light.studio_main",
            climate: "climate.studio_main",
            temp: "sensor.studio_temp"
          }
        },
        {
          id: "bedroom",
          name: "Sleeping Alcove",
          kind: "bedroom",
          floor_z: 0.0,
          wall_h: 2.6,
          color: "#a78bfa",
          poly: [[5.4, 2.2], [8.6, 2.2], [8.6, 5.8], [5.4, 5.8]],
          entities: {
            light: "light.alcove",
            climate: "climate.alcove",
            temp: "sensor.alcove_temp"
          }
        },
        {
          id: "bath",
          name: "Spa Bath",
          kind: "bath",
          floor_z: 0.0,
          wall_h: 2.6,
          color: "#0ea5e9",
          poly: [[5.4, 0], [7.2, 0], [7.2, 2.2], [5.4, 2.2]],
          entities: {
            light: "light.studio_bath",
            climate: "climate.studio_bath",
            temp: "sensor.studio_bath_temp"
          }
        },
        {
          id: "entry",
          name: "Smart Entry",
          kind: "hallway",
          floor_z: 0.0,
          wall_h: 2.6,
          color: "#818cf8",
          poly: [[7.2, 0], [8.6, 0], [8.6, 2.2], [7.2, 2.2]],
          entities: {
            light: "light.entry",
            climate: "climate.entry",
            temp: "sensor.entry_temp"
          }
        }
      ],
      props: [
        // Living & Kitchen zone
        { id: "st_sofa", kind: "furniture", label: "Compact Sofa", x: 0.55, y: 0.80, z: 0.0, w: 2.15, d: 0.90, h: 0.78, color: "#475569" },
        { id: "st_table", kind: "furniture", label: "Round Table", x: 1.15, y: 2.05, z: 0.0, w: 0.95, d: 0.75, h: 0.42, color: "#b45309" },
        { id: "st_tv", kind: "furniture", label: "Lowboard", x: 0.75, y: 3.25, z: 0.0, w: 1.85, d: 0.40, h: 0.48, color: "#64748b" },
        { id: "st_kitchen", kind: "furniture", label: "Galley Kitchen", x: 0.25, y: 5.05, z: 0.0, w: 3.60, d: 0.65, h: 0.90, color: "#334155" },
        { id: "st_bar", kind: "furniture", label: "Breakfast Bar", x: 3.30, y: 3.65, z: 0.0, w: 1.65, d: 0.68, h: 0.92, color: "#b45309" },
        { id: "st_win_w", kind: "window", label: "West Window", x: 0.0, y: 1.10, z: 0.75, w: 0.12, d: 2.40, h: 1.45, color: "#38bdf8" },

        // Sleeping Alcove
        { id: "st_bed", kind: "furniture", label: "Double Bed", x: 6.20, y: 3.15, z: 0.0, w: 2.05, d: 1.65, h: 0.55, color: "#6366f1" },
        { id: "st_wardrobe", kind: "furniture", label: "Closet", x: 5.65, y: 5.15, z: 0.0, w: 2.10, d: 0.55, h: 2.15, color: "#475569" },
        { id: "st_win_n", kind: "window", label: "Alcove Window", x: 8.48, y: 3.10, z: 0.80, w: 0.12, d: 1.50, h: 1.30, color: "#38bdf8" },

        // Bath
        { id: "st_shower", kind: "furniture", label: "Walk-in Shower", x: 5.55, y: 0.15, z: 0.0, w: 0.95, d: 0.95, h: 0.18, color: "#0284c7" },
        { id: "st_vanity", kind: "furniture", label: "Vanity", x: 5.60, y: 1.55, z: 0.0, w: 1.10, d: 0.48, h: 0.85, color: "#64748b" },

        // Entry
        { id: "st_door", kind: "door", label: "Studio Entry Door", x: 7.45, y: 0.0, z: 0.0, w: 0.92, d: 0.14, h: 2.10, color: "#f59e0b" }
      ],
      devices: [
        {
          id: "st_radar",
          kind: "radar",
          label: "Entry mmWave Sensor",
          room: "entry",
          x: 8.25,
          y: 1.65,
          z: 1.40,
          yaw_deg: 155,
          range_m: 4.2,
          fov_deg: 68,
          entity: "binary_sensor.entry_radar"
        },
        {
          id: "st_door_sensor",
          kind: "sensor",
          label: "Entry Door Contact",
          room: "entry",
          x: 7.90,
          y: 0.16,
          z: 1.15,
          entity: "binary_sensor.front_door"
        },
        {
          id: "st_spk_main",
          kind: "speaker",
          label: "Studio Smart Speaker",
          room: "living",
          x: 2.40,
          y: 3.45,
          z: 0.62,
          entity: "media_player.studio_speaker"
        },
        {
          id: "st_light_main",
          kind: "light",
          label: "Studio Track Light",
          room: "living",
          x: 2.65,
          y: 2.90,
          z: 2.40,
          entity: "light.studio_main"
        },
        {
          id: "st_light_alcove",
          kind: "light",
          label: "Alcove Pendant",
          room: "bedroom",
          x: 7.05,
          y: 3.95,
          z: 2.30,
          entity: "light.alcove"
        },
        {
          id: "st_trv_main",
          kind: "thermostat",
          label: "Studio Thermostat",
          room: "living",
          x: 0.25,
          y: 2.25,
          z: 0.55,
          entity: "climate.studio_main"
        },
        {
          id: "st_trv_alcove",
          kind: "thermostat",
          label: "Alcove TRV",
          room: "bedroom",
          x: 8.35,
          y: 3.85,
          z: 0.55,
          entity: "climate.alcove"
        }
      ],
      acoustics: [
        { from: "living", to: "bedroom", label: "Open sliding partition" },
        { from: "living", to: "entry", label: "Open studio sightline" }
      ]
    },

    // =========================================================================
    // 3. TWO-STORY TOWNHOUSE (6 rooms across Ground z=0.0m & Upper z=2.9m)
    // =========================================================================
    {
      id: "two-story-townhouse",
      version: 1,
      name: "Two-Story Townhouse",
      subtitle: "Fictional demo home · 6 rooms · 2 stories (z=0.0 m & z=2.9 m)",
      units: "m",
      rooms: [
        // Ground Floor (z = 0.0m)
        {
          id: "gf_lounge",
          name: "Ground Lounge",
          kind: "living",
          floor_z: 0.0,
          wall_h: 2.6,
          color: "#38bdf8",
          poly: [[0, 0], [4.6, 0], [4.6, 4.4], [0, 4.4]],
          entities: {
            light: "light.ground_lounge",
            climate: "climate.ground_lounge",
            temp: "sensor.ground_lounge_temp"
          }
        },
        {
          id: "gf_kitchen",
          name: "Kitchen & Dining",
          kind: "kitchen",
          floor_z: 0.0,
          wall_h: 2.6,
          color: "#2dd4bf",
          poly: [[4.6, 0], [8.4, 0], [8.4, 4.4], [4.6, 4.4]],
          entities: {
            light: "light.ground_kitchen",
            climate: "climate.ground_kitchen",
            temp: "sensor.ground_kitchen_temp"
          }
        },
        {
          id: "gf_hall",
          name: "Stair Entry Hall",
          kind: "hallway",
          floor_z: 0.0,
          wall_h: 2.6,
          color: "#818cf8",
          poly: [[0, 4.4], [8.4, 4.4], [8.4, 6.0], [0, 6.0]],
          entities: {
            light: "light.stair_hall",
            climate: "climate.stair_hall",
            temp: "sensor.stair_hall_temp"
          }
        },

        // Upper Floor (z = 2.9m)
        {
          id: "uf_master",
          name: "Upper Primary Suite",
          kind: "bedroom",
          floor_z: 2.9,
          wall_h: 2.5,
          color: "#a78bfa",
          poly: [[0, 0], [4.6, 0], [4.6, 4.4], [0, 4.4]],
          entities: {
            light: "light.upper_master",
            climate: "climate.upper_master",
            temp: "sensor.upper_master_temp"
          }
        },
        {
          id: "uf_office",
          name: "Upper Flex Studio",
          kind: "office",
          floor_z: 2.9,
          wall_h: 2.5,
          color: "#60a5fa",
          poly: [[4.6, 0], [8.4, 0], [8.4, 4.4], [4.6, 4.4]],
          entities: {
            light: "light.upper_office",
            climate: "climate.upper_office",
            temp: "sensor.upper_office_temp"
          }
        },
        {
          id: "uf_bath",
          name: "Upper Gallery & Bath",
          kind: "bath",
          floor_z: 2.9,
          wall_h: 2.5,
          color: "#0ea5e9",
          poly: [[0, 4.4], [8.4, 4.4], [8.4, 6.0], [0, 6.0]],
          entities: {
            light: "light.upper_bath",
            climate: "climate.upper_bath",
            temp: "sensor.upper_bath_temp"
          }
        }
      ],
      props: [
        // Ground Floor Furniture (z = 0.0)
        { id: "th_sofa", kind: "furniture", label: "Lounge Sofa", x: 0.50, y: 0.65, z: 0.0, w: 2.35, d: 0.92, h: 0.78, color: "#475569" },
        { id: "th_coffee", kind: "furniture", label: "Coffee Table", x: 1.15, y: 1.95, z: 0.0, w: 1.15, d: 0.65, h: 0.42, color: "#b45309" },
        { id: "th_media", kind: "furniture", label: "TV Wall Unit", x: 0.70, y: 3.72, z: 0.0, w: 2.10, d: 0.45, h: 0.56, color: "#64748b" },
        { id: "th_k_counter", kind: "furniture", label: "Kitchen Counter", x: 5.05, y: 0.25, z: 0.0, w: 3.10, d: 0.68, h: 0.90, color: "#334155" },
        { id: "th_dining", kind: "furniture", label: "Dining Table", x: 5.45, y: 2.00, z: 0.0, w: 1.95, d: 1.00, h: 0.76, color: "#b45309" },
        { id: "th_door", kind: "door", label: "Townhouse Front Door", x: 7.05, y: 5.86, z: 0.0, w: 0.96, d: 0.14, h: 2.15, color: "#f59e0b" },
        { id: "th_win_gf", kind: "window", label: "Garden Window", x: 0.85, y: 0.0, z: 0.70, w: 2.60, d: 0.12, h: 1.50, color: "#38bdf8" },

        // Multi-step staircase climbing from Ground Hall (z=0.0) to Upper Gallery (z=2.9)
        { id: "th_st1", kind: "stair", label: "Stair 1", x: 1.20, y: 4.75, z: 0.0, w: 0.45, d: 1.00, h: 0.36, color: "#a78bfa" },
        { id: "th_st2", kind: "stair", label: "Stair 2", x: 1.65, y: 4.75, z: 0.0, w: 0.45, d: 1.00, h: 0.72, color: "#a78bfa" },
        { id: "th_st3", kind: "stair", label: "Stair 3", x: 2.10, y: 4.75, z: 0.0, w: 0.45, d: 1.00, h: 1.08, color: "#a78bfa" },
        { id: "th_st4", kind: "stair", label: "Stair 4", x: 2.55, y: 4.75, z: 0.0, w: 0.45, d: 1.00, h: 1.45, color: "#a78bfa" },
        { id: "th_st5", kind: "stair", label: "Stair 5", x: 3.00, y: 4.75, z: 0.0, w: 0.45, d: 1.00, h: 1.81, color: "#a78bfa" },
        { id: "th_st6", kind: "stair", label: "Stair 6", x: 3.45, y: 4.75, z: 0.0, w: 0.45, d: 1.00, h: 2.17, color: "#a78bfa" },
        { id: "th_st7", kind: "stair", label: "Stair 7", x: 3.90, y: 4.75, z: 0.0, w: 0.45, d: 1.00, h: 2.53, color: "#a78bfa" },
        { id: "th_st8", kind: "stair", label: "Stair 8", x: 4.35, y: 4.75, z: 0.0, w: 0.45, d: 1.00, h: 2.90, color: "#a78bfa" },

        // Upper Floor Furniture (z = 2.9)
        { id: "th_bed", kind: "furniture", label: "King Bed", x: 0.85, y: 1.05, z: 2.9, w: 2.10, d: 1.85, h: 0.58, color: "#6366f1" },
        { id: "th_wardrobe", kind: "furniture", label: "Master Closet", x: 0.50, y: 3.65, z: 2.9, w: 2.50, d: 0.58, h: 2.05, color: "#475569" },
        { id: "th_desk", kind: "furniture", label: "Studio Desk", x: 5.45, y: 0.65, z: 2.9, w: 1.90, d: 0.80, h: 0.76, color: "#b45309" },
        { id: "th_shelf", kind: "furniture", label: "Studio Shelf", x: 7.70, y: 1.95, z: 2.9, w: 0.48, d: 1.85, h: 1.85, color: "#64748b" },
        { id: "th_tub", kind: "furniture", label: "Upper Soaking Tub", x: 5.95, y: 4.70, z: 2.9, w: 1.75, d: 0.82, h: 0.58, color: "#0284c7" },
        { id: "th_win_uf", kind: "window", label: "Upper Panorama", x: 0.85, y: 0.0, z: 3.60, w: 2.60, d: 0.12, h: 1.45, color: "#38bdf8" }
      ],
      devices: [
        {
          id: "th_radar_gf",
          kind: "radar",
          label: "Ground Hall mmWave",
          room: "gf_hall",
          x: 7.90,
          y: 5.15,
          z: 1.40,
          yaw_deg: 180,
          range_m: 3.8,
          fov_deg: 58,
          entity: "binary_sensor.ground_hall_radar"
        },
        {
          id: "th_radar_uf",
          kind: "radar",
          label: "Upper Landing mmWave",
          room: "uf_bath",
          x: 5.40,
          y: 5.20,
          z: 4.30,
          yaw_deg: 225,
          range_m: 3.4,
          fov_deg: 62,
          entity: "binary_sensor.upper_landing_radar"
        },
        {
          id: "th_door_sensor",
          kind: "sensor",
          label: "Front Door Contact",
          room: "gf_hall",
          x: 7.50,
          y: 5.82,
          z: 1.15,
          entity: "binary_sensor.front_door"
        },
        {
          id: "th_spk_gf",
          kind: "speaker",
          label: "Lounge Smart Speaker",
          room: "gf_lounge",
          x: 2.25,
          y: 3.85,
          z: 0.65,
          entity: "media_player.ground_speaker"
        },
        {
          id: "th_spk_uf",
          kind: "speaker",
          label: "Studio Smart Speaker",
          room: "uf_office",
          x: 6.40,
          y: 0.95,
          z: 3.70,
          entity: "media_player.upper_speaker"
        },
        {
          id: "th_light_gf_lounge",
          kind: "light",
          label: "Lounge Pendant",
          room: "gf_lounge",
          x: 2.30,
          y: 2.20,
          z: 2.35,
          entity: "light.ground_lounge"
        },
        {
          id: "th_light_gf_kitchen",
          kind: "light",
          label: "Kitchen Linear",
          room: "gf_kitchen",
          x: 6.50,
          y: 2.20,
          z: 2.35,
          entity: "light.ground_kitchen"
        },
        {
          id: "th_light_uf_master",
          kind: "light",
          label: "Master Halo",
          room: "uf_master",
          x: 2.30,
          y: 2.15,
          z: 5.20,
          entity: "light.upper_master"
        },
        {
          id: "th_light_uf_office",
          kind: "light",
          label: "Office Track",
          room: "uf_office",
          x: 6.50,
          y: 2.15,
          z: 5.20,
          entity: "light.upper_office"
        },
        {
          id: "th_trv_gf",
          kind: "thermostat",
          label: "Ground Thermostat",
          room: "gf_lounge",
          x: 2.10,
          y: 0.20,
          z: 0.55,
          entity: "climate.ground_lounge"
        },
        {
          id: "th_trv_uf",
          kind: "thermostat",
          label: "Upper Suite TRV",
          room: "uf_master",
          x: 2.10,
          y: 0.20,
          z: 3.45,
          entity: "climate.upper_master"
        }
      ],
      acoustics: [
        { from: "gf_lounge", to: "gf_kitchen", label: "Open living-dining" },
        { from: "gf_lounge", to: "gf_hall", label: "Staircase archway" },
        { from: "gf_hall", to: "uf_bath", label: "Open stairwell shaft" },
        { from: "uf_bath", to: "uf_master", label: "Upper landing" },
        { from: "uf_bath", to: "uf_office", label: "Upper gallery" }
      ]
    }
  ];

  // Sensible varied demo temperatures by room kind so Thermal X-Ray shines immediately
  const DEMO_TEMP_BY_KIND = {
    living:  { current: 21.4, target: 21.5 },
    kitchen: { current: 22.3, target: 21.0 },
    dining:  { current: 21.1, target: 21.0 },
    hallway: { current: 19.6, target: 19.5 },
    office:  { current: 18.8, target: 20.5 },
    bedroom: { current: 17.6, target: 18.0 },
    bath:    { current: 23.2, target: 23.0 },
    balcony: { current: 15.2, target: 16.0 }
  };

  /**
   * Pick a great starting position for the virtual person (inside the first radar cone if present).
   * @param {object} project
   * @returns {{ active: boolean, x: number, y: number, z: number }}
   */
  function pickInitialPerson(project) {
    const rooms = (project && project.rooms) || [];
    const devices = (project && project.devices) || [];
    const radar = devices.find(function (d) { return d.kind === "radar"; });
    if (radar) {
      const rad = ((Number(radar.yaw_deg) || 0) * Math.PI) / 180;
      const dist = Math.min((Number(radar.range_m) || 3.5) * 0.52, 2.0);
      const px = Number((radar.x + Math.cos(rad) * dist).toFixed(2));
      const py = Number((radar.y + Math.sin(rad) * dist).toFixed(2));
      let pz = 0;
      for (let i = 0; i < rooms.length; i++) {
        if (pointInPolygon2D(px, py, rooms[i].poly)) {
          const rz = Number(rooms[i].floor_z) || 0;
          if (Math.abs((rz + 0.9) - (radar.z != null ? radar.z : 1.4)) <= 1.65) {
            pz = rz;
            break;
          }
        }
      }
      return { active: true, x: px, y: py, z: pz };
    }
    if (rooms.length > 0 && Array.isArray(rooms[0].poly) && rooms[0].poly.length) {
      let sx = 0, sy = 0;
      for (let i = 0; i < rooms[0].poly.length; i++) {
        sx += rooms[0].poly[i][0];
        sy += rooms[0].poly[i][1];
      }
      return {
        active: true,
        x: Number((sx / rooms[0].poly.length).toFixed(2)),
        y: Number((sy / rooms[0].poly.length).toFixed(2)),
        z: Number(rooms[0].floor_z) || 0
      };
    }
    return { active: true, x: 5.5, y: 2.0, z: 0.0 };
  }

  /**
   * Create the initial live-state dictionary for Demo Mode keyed by entity_id.
   * @param {object} project
   * @returns {object}
   */
  function createDemoState(project) {
    const person = pickInitialPerson(project);
    const entities = {};
    const rooms = (project && project.rooms) || [];
    const devices = (project && project.devices) || [];

    // Populate room lights, climate, and temperature sensors
    rooms.forEach(function (room, idx) {
      const ents = room.entities || {};
      const defaultLightOn = room.kind === "living" || room.kind === "dining" || room.kind === "kitchen" || idx === 0;
      if (ents.light) {
        entities[ents.light] = {
          state: defaultLightOn ? "on" : "off",
          brightness: defaultLightOn ? 220 : 0,
          friendly_name: room.name + " Light"
        };
      }
      const baseT = DEMO_TEMP_BY_KIND[room.kind] || { current: 20.5, target: 21.0 };
      // Slight deterministic variance per room index so even same-kind rooms differ subtly
      const jitter = ((idx % 3) - 1) * 0.2;
      const curT = Number((baseT.current + jitter).toFixed(1));
      const tgtT = Number(baseT.target.toFixed(1));
      const heating = curT < tgtT - 0.1;
      if (ents.climate) {
        entities[ents.climate] = {
          state: heating ? "heat" : "auto",
          current_temp: curT,
          target_temp: tgtT,
          hvac_action: heating ? "heating" : "idle",
          _base_temp: curT,
          friendly_name: room.name + " Climate"
        };
      }
      if (ents.temp) {
        entities[ents.temp] = {
          state: curT.toFixed(1),
          value: curT,
          unit: "°C",
          device_class: "temperature",
          _base_temp: curT,
          friendly_name: room.name + " Temperature"
        };
      }
    });

    // Populate device entities (radars, doors, speakers, washers, extra lights/thermostats)
    let firstSpeakerFound = false;
    devices.forEach(function (dev) {
      if (!dev.entity) return;
      if (dev.kind === "radar") {
        const res = evaluateRadar(dev, person);
        entities[dev.entity] = {
          state: res.detected ? "on" : "off",
          distance_m: res.distance_m,
          device_class: "occupancy",
          friendly_name: dev.label
        };
      } else if (dev.kind === "speaker") {
        const playing = !firstSpeakerFound;
        firstSpeakerFound = true;
        entities[dev.entity] = {
          state: playing ? "playing" : "idle",
          volume: playing ? 0.35 : 0.25,
          media_title: playing ? "Nordic Ambient Radio" : "",
          friendly_name: dev.label
        };
      } else if (dev.kind === "sensor") {
        if (!entities[dev.entity]) {
          entities[dev.entity] = {
            state: "off",
            device_class: dev.entity.indexOf("door") !== -1 ? "door" : "motion",
            friendly_name: dev.label
          };
        }
      } else if (dev.kind === "washer") {
        entities[dev.entity] = {
          state: "4.2",
          value: 4.2,
          unit: "W",
          device_class: "power",
          friendly_name: dev.label
        };
      } else if (dev.kind === "light") {
        if (!entities[dev.entity]) {
          entities[dev.entity] = {
            state: "on",
            brightness: 210,
            friendly_name: dev.label
          };
        }
      } else if (dev.kind === "thermostat") {
        if (!entities[dev.entity]) {
          entities[dev.entity] = {
            state: "heat",
            current_temp: 20.6,
            target_temp: 21.0,
            hvac_action: "heating",
            _base_temp: 20.6,
            friendly_name: dev.label
          };
        }
      }
    });

    // Ensure binary_sensor.front_door always exists for quick demo toggle
    if (!entities["binary_sensor.front_door"]) {
      entities["binary_sensor.front_door"] = {
        state: "off",
        device_class: "door",
        friendly_name: "Front Door"
      };
    }

    return {
      mode: "demo",
      connected: true,
      ambientOffsetC: 0,
      person: person,
      entities: entities
    };
  }

  F2T.PRESETS = PRESETS;
  F2T.cloneProject = cloneProject;
  F2T.computeArea = computeArea;
  F2T.pointInPolygon2D = pointInPolygon2D;
  F2T.evaluateRadar = evaluateRadar;
  F2T.createDemoState = createDemoState;
})(window.F2T = window.F2T || {});
