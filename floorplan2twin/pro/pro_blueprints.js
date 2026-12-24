/* Floorplan2Twin Pro — 12 Architectural Starter Blueprints
 * Zero external dependencies. Vanilla JS IIFE.
 * Exposes window.F2T.PRO_BLUEPRINTS and merges them into window.F2T.PRESETS (deduplicated by id).
 * 100% fictional geometry, entity IDs, and demo metadata — zero PII.
 */
(function (global) {
  "use strict";

  var F2T = (global.F2T = global.F2T || {});

  var PRO_BLUEPRINTS = [
  {
    "id": "nordic-loft",
    "version": 1,
    "name": "Nordic Split-Level Loft",
    "subtitle": "Pro blueprint · 7 rooms · split-level sunken living (-0.6 m)",
    "units": "m",
    "rooms": [
      {
        "id": "living",
        "name": "Living Studio",
        "kind": "living",
        "floor_z": -0.6,
        "wall_h": 3.1,
        "color": "#38bdf8",
        "poly": [
          [
            0,
            0
          ],
          [
            5.2,
            0
          ],
          [
            5.2,
            4.4
          ],
          [
            0,
            4.4
          ]
        ],
        "entities": {
          "light": "light.living",
          "climate": "climate.living",
          "temp": "sensor.living_temp"
        }
      },
      {
        "id": "hallway",
        "name": "Central Hallway",
        "kind": "hallway",
        "floor_z": 0.0,
        "wall_h": 2.5,
        "color": "#818cf8",
        "poly": [
          [
            7.4,
            0
          ],
          [
            8.8,
            0
          ],
          [
            8.8,
            4.4
          ],
          [
            5.2,
            4.4
          ],
          [
            5.2,
            1.8
          ],
          [
            7.4,
            1.8
          ]
        ],
        "entities": {
          "light": "light.hallway",
          "climate": "climate.hallway",
          "temp": "sensor.hallway_temp"
        }
      },
      {
        "id": "dining",
        "name": "Dining Alcove",
        "kind": "dining",
        "floor_z": 0.0,
        "wall_h": 2.5,
        "color": "#34d399",
        "poly": [
          [
            5.2,
            4.4
          ],
          [
            8.8,
            4.4
          ],
          [
            8.8,
            7.2
          ],
          [
            5.2,
            7.2
          ]
        ],
        "entities": {
          "light": "light.dining",
          "climate": "climate.dining",
          "temp": "sensor.dining_temp"
        }
      },
      {
        "id": "kitchen",
        "name": "Open Kitchen",
        "kind": "kitchen",
        "floor_z": 0.0,
        "wall_h": 2.5,
        "color": "#2dd4bf",
        "poly": [
          [
            8.8,
            4.4
          ],
          [
            12.0,
            4.4
          ],
          [
            12.0,
            7.2
          ],
          [
            8.8,
            7.2
          ]
        ],
        "entities": {
          "light": "light.kitchen",
          "climate": "climate.kitchen",
          "temp": "sensor.kitchen_temp"
        }
      },
      {
        "id": "bedroom",
        "name": "Primary Bedroom",
        "kind": "bedroom",
        "floor_z": 0.0,
        "wall_h": 2.5,
        "color": "#a78bfa",
        "poly": [
          [
            8.8,
            0
          ],
          [
            12.0,
            0
          ],
          [
            12.0,
            4.4
          ],
          [
            8.8,
            4.4
          ]
        ],
        "entities": {
          "light": "light.bedroom",
          "climate": "climate.bedroom",
          "temp": "sensor.bedroom_temp"
        }
      },
      {
        "id": "office",
        "name": "Home Office",
        "kind": "office",
        "floor_z": 0.0,
        "wall_h": 2.5,
        "color": "#60a5fa",
        "poly": [
          [
            0,
            4.4
          ],
          [
            5.2,
            4.4
          ],
          [
            5.2,
            7.2
          ],
          [
            0,
            7.2
          ]
        ],
        "entities": {
          "light": "light.office",
          "climate": "climate.office",
          "temp": "sensor.office_temp"
        }
      },
      {
        "id": "bath",
        "name": "Nordic Bath",
        "kind": "bath",
        "floor_z": 0.0,
        "wall_h": 2.5,
        "color": "#0ea5e9",
        "poly": [
          [
            5.2,
            0
          ],
          [
            7.4,
            0
          ],
          [
            7.4,
            1.8
          ],
          [
            5.2,
            1.8
          ]
        ],
        "entities": {
          "light": "light.bath",
          "climate": "climate.bath",
          "temp": "sensor.bath_temp"
        }
      }
    ],
    "props": [
      {
        "id": "nl_st1",
        "kind": "stair",
        "label": "Oak Step 1",
        "x": 4.4,
        "y": 2.15,
        "z": -0.6,
        "w": 0.2,
        "d": 1.55,
        "h": 0.15,
        "color": "#a78bfa"
      },
      {
        "id": "nl_st2",
        "kind": "stair",
        "label": "Oak Step 2",
        "x": 4.6,
        "y": 2.15,
        "z": -0.6,
        "w": 0.2,
        "d": 1.55,
        "h": 0.3,
        "color": "#a78bfa"
      },
      {
        "id": "nl_st3",
        "kind": "stair",
        "label": "Oak Step 3",
        "x": 4.8,
        "y": 2.15,
        "z": -0.6,
        "w": 0.2,
        "d": 1.55,
        "h": 0.45,
        "color": "#a78bfa"
      },
      {
        "id": "nl_st4",
        "kind": "stair",
        "label": "Oak Step 4",
        "x": 5.0,
        "y": 2.15,
        "z": -0.6,
        "w": 0.2,
        "d": 1.55,
        "h": 0.6,
        "color": "#a78bfa"
      },
      {
        "id": "nl_sofa",
        "kind": "furniture",
        "label": "Modular Sofa",
        "x": 0.45,
        "y": 0.65,
        "z": -0.6,
        "w": 2.45,
        "d": 0.92,
        "h": 0.78,
        "color": "#475569"
      },
      {
        "id": "nl_chaise",
        "kind": "furniture",
        "label": "Sofa Chaise",
        "x": 0.45,
        "y": 1.57,
        "z": -0.6,
        "w": 0.95,
        "d": 1.05,
        "h": 0.5,
        "color": "#475569"
      },
      {
        "id": "nl_coffee",
        "kind": "furniture",
        "label": "Oak Coffee Table",
        "x": 1.7,
        "y": 1.95,
        "z": -0.6,
        "w": 1.25,
        "d": 0.7,
        "h": 0.4,
        "color": "#b45309"
      },
      {
        "id": "nl_media",
        "kind": "furniture",
        "label": "Media Console",
        "x": 0.75,
        "y": 3.78,
        "z": -0.6,
        "w": 2.4,
        "d": 0.44,
        "h": 0.54,
        "color": "#64748b"
      },
      {
        "id": "nl_chair",
        "kind": "furniture",
        "label": "Lounge Chair",
        "x": 3.3,
        "y": 0.8,
        "z": -0.6,
        "w": 0.82,
        "d": 0.82,
        "h": 0.76,
        "color": "#d97706"
      },
      {
        "id": "nl_win_liv",
        "kind": "window",
        "label": "South Panorama",
        "x": 0.75,
        "y": 0.0,
        "z": -0.1,
        "w": 3.5,
        "d": 0.12,
        "h": 1.95,
        "color": "#38bdf8"
      },
      {
        "id": "nl_bench",
        "kind": "furniture",
        "label": "Entry Bench",
        "x": 5.55,
        "y": 3.85,
        "z": 0.0,
        "w": 1.3,
        "d": 0.42,
        "h": 0.48,
        "color": "#b45309"
      },
      {
        "id": "nl_door",
        "kind": "door",
        "label": "Front Door",
        "x": 7.62,
        "y": 0.0,
        "z": 0.0,
        "w": 0.96,
        "d": 0.14,
        "h": 2.15,
        "color": "#f59e0b"
      },
      {
        "id": "nl_dining",
        "kind": "furniture",
        "label": "Nordic Dining Table",
        "x": 6.0,
        "y": 5.15,
        "z": 0.0,
        "w": 2.0,
        "d": 1.0,
        "h": 0.76,
        "color": "#b45309"
      },
      {
        "id": "nl_credenza",
        "kind": "furniture",
        "label": "Credenza",
        "x": 5.5,
        "y": 6.66,
        "z": 0.0,
        "w": 1.8,
        "d": 0.42,
        "h": 0.84,
        "color": "#64748b"
      },
      {
        "id": "nl_k_north",
        "kind": "furniture",
        "label": "Kitchen Counter",
        "x": 9.0,
        "y": 6.46,
        "z": 0.0,
        "w": 2.85,
        "d": 0.64,
        "h": 0.9,
        "color": "#334155"
      },
      {
        "id": "nl_k_east",
        "kind": "furniture",
        "label": "Appliance Wall",
        "x": 11.24,
        "y": 4.82,
        "z": 0.0,
        "w": 0.64,
        "d": 1.64,
        "h": 0.9,
        "color": "#334155"
      },
      {
        "id": "nl_island",
        "kind": "furniture",
        "label": "Kitchen Island",
        "x": 9.15,
        "y": 4.95,
        "z": 0.0,
        "w": 1.55,
        "d": 0.76,
        "h": 0.92,
        "color": "#475569"
      },
      {
        "id": "nl_win_kit",
        "kind": "window",
        "label": "Kitchen Window",
        "x": 9.45,
        "y": 7.08,
        "z": 0.95,
        "w": 1.85,
        "d": 0.12,
        "h": 1.15,
        "color": "#38bdf8"
      },
      {
        "id": "nl_bed",
        "kind": "furniture",
        "label": "Queen Platform Bed",
        "x": 9.65,
        "y": 1.2,
        "z": 0.0,
        "w": 2.1,
        "d": 1.75,
        "h": 0.56,
        "color": "#6366f1"
      },
      {
        "id": "nl_wardrobe",
        "kind": "furniture",
        "label": "Built-in Wardrobe",
        "x": 9.05,
        "y": 3.7,
        "z": 0.0,
        "w": 2.4,
        "d": 0.58,
        "h": 2.1,
        "color": "#475569"
      },
      {
        "id": "nl_night",
        "kind": "furniture",
        "label": "Nightstand",
        "x": 11.15,
        "y": 0.5,
        "z": 0.0,
        "w": 0.52,
        "d": 0.45,
        "h": 0.5,
        "color": "#b45309"
      },
      {
        "id": "nl_win_bed",
        "kind": "window",
        "label": "East Window",
        "x": 11.88,
        "y": 1.35,
        "z": 0.75,
        "w": 0.12,
        "d": 1.65,
        "h": 1.35,
        "color": "#38bdf8"
      },
      {
        "id": "nl_desk",
        "kind": "furniture",
        "label": "Standing Desk",
        "x": 0.65,
        "y": 5.95,
        "z": 0.0,
        "w": 1.8,
        "d": 0.8,
        "h": 0.76,
        "color": "#b45309"
      },
      {
        "id": "nl_ochair",
        "kind": "furniture",
        "label": "Task Chair",
        "x": 1.25,
        "y": 5.2,
        "z": 0.0,
        "w": 0.62,
        "d": 0.62,
        "h": 0.92,
        "color": "#334155"
      },
      {
        "id": "nl_shelf",
        "kind": "furniture",
        "label": "Oak Bookshelf",
        "x": 3.15,
        "y": 6.66,
        "z": 0.0,
        "w": 1.65,
        "d": 0.38,
        "h": 1.9,
        "color": "#64748b"
      },
      {
        "id": "nl_win_off",
        "kind": "window",
        "label": "Office Window",
        "x": 0.8,
        "y": 7.08,
        "z": 0.8,
        "w": 1.9,
        "d": 0.12,
        "h": 1.3,
        "color": "#38bdf8"
      },
      {
        "id": "nl_tub",
        "kind": "furniture",
        "label": "Soaking Tub",
        "x": 5.34,
        "y": 0.14,
        "z": 0.0,
        "w": 1.45,
        "d": 0.74,
        "h": 0.56,
        "color": "#0284c7"
      },
      {
        "id": "nl_vanity",
        "kind": "furniture",
        "label": "Vanity Sink",
        "x": 5.45,
        "y": 1.22,
        "z": 0.0,
        "w": 1.12,
        "d": 0.46,
        "h": 0.84,
        "color": "#64748b"
      }
    ],
    "devices": [
      {
        "id": "nl_radar_hall",
        "kind": "radar",
        "label": "Hallway LD2410 mmWave",
        "room": "hallway",
        "x": 8.55,
        "y": 2.95,
        "z": 1.45,
        "entity": "binary_sensor.hallway_radar",
        "yaw_deg": 180,
        "range_m": 3.7,
        "fov_deg": 64
      },
      {
        "id": "nl_radar_liv",
        "kind": "radar",
        "label": "Living Studio LD2450",
        "room": "living",
        "x": 0.3,
        "y": 0.3,
        "z": 1.15,
        "entity": "binary_sensor.living_radar",
        "yaw_deg": 42,
        "range_m": 4.6,
        "fov_deg": 90
      },
      {
        "id": "nl_door_cnt",
        "kind": "sensor",
        "label": "Front Door Contact",
        "room": "hallway",
        "x": 8.1,
        "y": 0.18,
        "z": 1.15,
        "entity": "binary_sensor.front_door"
      },
      {
        "id": "nl_spk_liv",
        "kind": "speaker",
        "label": "Living Studio Speaker",
        "room": "living",
        "x": 2.75,
        "y": 3.92,
        "z": 0.1,
        "entity": "media_player.living_speaker"
      },
      {
        "id": "nl_spk_kit",
        "kind": "speaker",
        "label": "Kitchen Voice Pod",
        "room": "kitchen",
        "x": 10.65,
        "y": 6.72,
        "z": 1.05,
        "entity": "media_player.kitchen_speaker"
      },
      {
        "id": "nl_spk_bed",
        "kind": "speaker",
        "label": "Bedroom Smart Speaker",
        "room": "bedroom",
        "x": 11.4,
        "y": 0.72,
        "z": 0.65,
        "entity": "media_player.bedroom_speaker"
      },
      {
        "id": "nl_l_liv",
        "kind": "light",
        "label": "Studio Pendant",
        "room": "living",
        "x": 2.4,
        "y": 2.2,
        "z": 2.2,
        "entity": "light.living"
      },
      {
        "id": "nl_l_hall",
        "kind": "light",
        "label": "Hallway Spots",
        "room": "hallway",
        "x": 7.0,
        "y": 3.1,
        "z": 2.35,
        "entity": "light.hallway"
      },
      {
        "id": "nl_l_din",
        "kind": "light",
        "label": "Dining Linear Lamp",
        "room": "dining",
        "x": 7.0,
        "y": 5.65,
        "z": 2.15,
        "entity": "light.dining"
      },
      {
        "id": "nl_l_kit",
        "kind": "light",
        "label": "Kitchen Island LED",
        "room": "kitchen",
        "x": 9.95,
        "y": 5.35,
        "z": 2.35,
        "entity": "light.kitchen"
      },
      {
        "id": "nl_l_off",
        "kind": "light",
        "label": "Desk Lightbar",
        "room": "office",
        "x": 1.65,
        "y": 6.15,
        "z": 1.85,
        "entity": "light.office"
      },
      {
        "id": "nl_l_bed",
        "kind": "light",
        "label": "Bedroom Halo",
        "room": "bedroom",
        "x": 10.45,
        "y": 2.1,
        "z": 2.35,
        "entity": "light.bedroom"
      },
      {
        "id": "nl_trv_liv",
        "kind": "thermostat",
        "label": "Living Radiator TRV",
        "room": "living",
        "x": 2.5,
        "y": 0.2,
        "z": -0.1,
        "entity": "climate.living"
      },
      {
        "id": "nl_trv_off",
        "kind": "thermostat",
        "label": "Office Radiator TRV",
        "room": "office",
        "x": 1.75,
        "y": 6.95,
        "z": 0.55,
        "entity": "climate.office"
      },
      {
        "id": "nl_trv_bed",
        "kind": "thermostat",
        "label": "Bedroom TRV",
        "room": "bedroom",
        "x": 11.75,
        "y": 2.15,
        "z": 0.55,
        "entity": "climate.bedroom"
      },
      {
        "id": "nl_trv_kit",
        "kind": "thermostat",
        "label": "Kitchen TRV",
        "room": "kitchen",
        "x": 10.35,
        "y": 6.95,
        "z": 0.65,
        "entity": "climate.kitchen"
      },
      {
        "id": "nl_washer",
        "kind": "washer",
        "label": "Heat-Pump Washer",
        "room": "bath",
        "x": 6.95,
        "y": 0.5,
        "z": 0.55,
        "entity": "sensor.washer_power"
      }
    ],
    "acoustics": [
      {
        "from": "living",
        "to": "hallway",
        "label": "Open stairs"
      },
      {
        "from": "hallway",
        "to": "dining",
        "label": "Open archway"
      },
      {
        "from": "dining",
        "to": "kitchen",
        "label": "Island pass-through"
      },
      {
        "from": "living",
        "to": "dining",
        "label": "Split-level acoustic spine"
      },
      {
        "from": "hallway",
        "to": "office",
        "label": "Glass door bleed"
      }
    ]
  },
  {
    "id": "urban-micro-studio",
    "version": 1,
    "name": "Urban Micro-Studio",
    "subtitle": "Pro blueprint · 4 zones · compact 37 m² city loft + balcony",
    "units": "m",
    "rooms": [
      {
        "id": "studio",
        "name": "Main Studio",
        "kind": "studio",
        "floor_z": 0.0,
        "wall_h": 2.65,
        "color": "#38bdf8",
        "poly": [
          [
            0,
            0
          ],
          [
            4.8,
            0
          ],
          [
            4.8,
            4.8
          ],
          [
            0,
            4.8
          ]
        ],
        "entities": {
          "light": "light.living",
          "climate": "climate.living",
          "temp": "sensor.living_temp"
        }
      },
      {
        "id": "bath",
        "name": "Wetroom Bath",
        "kind": "bath",
        "floor_z": 0.0,
        "wall_h": 2.65,
        "color": "#0ea5e9",
        "poly": [
          [
            4.8,
            0
          ],
          [
            6.6,
            0
          ],
          [
            6.6,
            2.4
          ],
          [
            4.8,
            2.4
          ]
        ],
        "entities": {
          "light": "light.bath",
          "climate": "climate.bath",
          "temp": "sensor.bath_temp"
        }
      },
      {
        "id": "entry",
        "name": "Entry Niche",
        "kind": "hallway",
        "floor_z": 0.0,
        "wall_h": 2.65,
        "color": "#818cf8",
        "poly": [
          [
            4.8,
            2.4
          ],
          [
            6.6,
            2.4
          ],
          [
            6.6,
            4.8
          ],
          [
            4.8,
            4.8
          ]
        ],
        "entities": {
          "light": "light.hallway",
          "climate": "climate.hallway",
          "temp": "sensor.hallway_temp"
        }
      },
      {
        "id": "balcony",
        "name": "Glass Balcony",
        "kind": "balcony",
        "floor_z": -0.05,
        "wall_h": 1.15,
        "color": "#34d399",
        "poly": [
          [
            0,
            4.8
          ],
          [
            4.8,
            4.8
          ],
          [
            4.8,
            6.0
          ],
          [
            0,
            6.0
          ]
        ],
        "entities": {
          "light": "light.balcony",
          "climate": "climate.balcony",
          "temp": "sensor.balcony_temp"
        }
      }
    ],
    "props": [
      {
        "id": "ms_bed",
        "kind": "furniture",
        "label": "Fold-Down Sofa Bed",
        "x": 0.35,
        "y": 0.4,
        "z": 0.0,
        "w": 2.1,
        "d": 1.45,
        "h": 0.56,
        "color": "#6366f1"
      },
      {
        "id": "ms_desk",
        "kind": "furniture",
        "label": "Compact Work Desk",
        "x": 3.1,
        "y": 0.35,
        "z": 0.0,
        "w": 1.4,
        "d": 0.65,
        "h": 0.75,
        "color": "#b45309"
      },
      {
        "id": "ms_chair",
        "kind": "furniture",
        "label": "Desk Chair",
        "x": 3.55,
        "y": 1.15,
        "z": 0.0,
        "w": 0.55,
        "d": 0.55,
        "h": 0.88,
        "color": "#334155"
      },
      {
        "id": "ms_galley",
        "kind": "furniture",
        "label": "Mini Galley Counter",
        "x": 0.25,
        "y": 3.85,
        "z": 0.0,
        "w": 2.8,
        "d": 0.65,
        "h": 0.9,
        "color": "#334155"
      },
      {
        "id": "ms_fridge",
        "kind": "furniture",
        "label": "Slim Fridge Tower",
        "x": 3.15,
        "y": 3.85,
        "z": 0.0,
        "w": 0.65,
        "d": 0.65,
        "h": 1.95,
        "color": "#64748b"
      },
      {
        "id": "ms_table",
        "kind": "furniture",
        "label": "Bistro Table",
        "x": 1.8,
        "y": 2.35,
        "z": 0.0,
        "w": 0.9,
        "d": 0.75,
        "h": 0.74,
        "color": "#b45309"
      },
      {
        "id": "ms_shower",
        "kind": "furniture",
        "label": "Glass Shower",
        "x": 4.95,
        "y": 0.15,
        "z": 0.0,
        "w": 0.95,
        "d": 0.95,
        "h": 0.16,
        "color": "#0284c7"
      },
      {
        "id": "ms_vanity",
        "kind": "furniture",
        "label": "Compact Vanity",
        "x": 5.05,
        "y": 1.75,
        "z": 0.0,
        "w": 1.15,
        "d": 0.45,
        "h": 0.84,
        "color": "#64748b"
      },
      {
        "id": "ms_closet",
        "kind": "furniture",
        "label": "Entry Wardrobe",
        "x": 5.95,
        "y": 2.65,
        "z": 0.0,
        "w": 0.55,
        "d": 1.8,
        "h": 2.2,
        "color": "#475569"
      },
      {
        "id": "ms_door",
        "kind": "door",
        "label": "Apartment Door",
        "x": 5.15,
        "y": 4.66,
        "z": 0.0,
        "w": 0.92,
        "d": 0.14,
        "h": 2.1,
        "color": "#f59e0b"
      },
      {
        "id": "ms_bal_door",
        "kind": "door",
        "label": "Balcony Slider",
        "x": 1.4,
        "y": 4.7,
        "z": 0.0,
        "w": 1.6,
        "d": 0.12,
        "h": 2.15,
        "color": "#38bdf8"
      },
      {
        "id": "ms_win_w",
        "kind": "window",
        "label": "City View Window",
        "x": 0.0,
        "y": 1.2,
        "z": 0.75,
        "w": 0.12,
        "d": 2.2,
        "h": 1.5,
        "color": "#38bdf8"
      },
      {
        "id": "ms_bal_tbl",
        "kind": "furniture",
        "label": "Balcony Café Set",
        "x": 0.85,
        "y": 5.1,
        "z": -0.05,
        "w": 1.1,
        "d": 0.65,
        "h": 0.72,
        "color": "#d97706"
      }
    ],
    "devices": [
      {
        "id": "ms_radar",
        "kind": "radar",
        "label": "Studio Corner LD2410",
        "room": "studio",
        "x": 4.55,
        "y": 3.3,
        "z": 1.45,
        "entity": "binary_sensor.living_radar",
        "yaw_deg": 205,
        "range_m": 4.3,
        "fov_deg": 80
      },
      {
        "id": "ms_door_cnt",
        "kind": "sensor",
        "label": "Front Door Contact",
        "room": "entry",
        "x": 5.6,
        "y": 4.62,
        "z": 1.15,
        "entity": "binary_sensor.front_door"
      },
      {
        "id": "ms_bal_cnt",
        "kind": "sensor",
        "label": "Balcony Slider Contact",
        "room": "studio",
        "x": 2.2,
        "y": 4.68,
        "z": 1.2,
        "entity": "binary_sensor.balcony_door"
      },
      {
        "id": "ms_spk",
        "kind": "speaker",
        "label": "Studio Smart Speaker",
        "room": "studio",
        "x": 3.6,
        "y": 0.55,
        "z": 0.85,
        "entity": "media_player.living_speaker"
      },
      {
        "id": "ms_l_main",
        "kind": "light",
        "label": "Studio Ceiling Track",
        "room": "studio",
        "x": 2.4,
        "y": 2.4,
        "z": 2.5,
        "entity": "light.living"
      },
      {
        "id": "ms_l_entry",
        "kind": "light",
        "label": "Entry Recessed Spot",
        "room": "entry",
        "x": 5.7,
        "y": 3.6,
        "z": 2.5,
        "entity": "light.hallway"
      },
      {
        "id": "ms_l_bath",
        "kind": "light",
        "label": "Vanity Mirror LED",
        "room": "bath",
        "x": 5.7,
        "y": 1.2,
        "z": 2.4,
        "entity": "light.bath"
      },
      {
        "id": "ms_trv",
        "kind": "thermostat",
        "label": "Studio Radiator TRV",
        "room": "studio",
        "x": 0.25,
        "y": 2.2,
        "z": 0.55,
        "entity": "climate.living"
      },
      {
        "id": "ms_washer",
        "kind": "washer",
        "label": "Under-Counter Washer",
        "room": "bath",
        "x": 6.1,
        "y": 0.45,
        "z": 0.45,
        "entity": "sensor.washer_power"
      }
    ],
    "acoustics": [
      {
        "from": "studio",
        "to": "entry",
        "label": "Open entry sightline"
      },
      {
        "from": "studio",
        "to": "balcony",
        "label": "Balcony sliding glass"
      },
      {
        "from": "studio",
        "to": "bath",
        "label": "Wetroom pocket door"
      }
    ]
  },
  {
    "id": "two-story-townhouse",
    "version": 1,
    "name": "Two-Story Townhouse",
    "subtitle": "Pro blueprint · 6 rooms · ground z=0.0 m & upper z=2.9 m + stairs",
    "units": "m",
    "rooms": [
      {
        "id": "gf_lounge",
        "name": "Ground Lounge",
        "kind": "living",
        "floor_z": 0.0,
        "wall_h": 2.6,
        "color": "#38bdf8",
        "poly": [
          [
            0,
            0
          ],
          [
            4.6,
            0
          ],
          [
            4.6,
            4.4
          ],
          [
            0,
            4.4
          ]
        ],
        "entities": {
          "light": "light.living",
          "climate": "climate.living",
          "temp": "sensor.living_temp"
        }
      },
      {
        "id": "gf_kitchen",
        "name": "Kitchen & Dining",
        "kind": "kitchen",
        "floor_z": 0.0,
        "wall_h": 2.6,
        "color": "#2dd4bf",
        "poly": [
          [
            4.6,
            0
          ],
          [
            8.4,
            0
          ],
          [
            8.4,
            4.4
          ],
          [
            4.6,
            4.4
          ]
        ],
        "entities": {
          "light": "light.kitchen",
          "climate": "climate.kitchen",
          "temp": "sensor.kitchen_temp"
        }
      },
      {
        "id": "gf_hall",
        "name": "Stair Entry Hall",
        "kind": "hallway",
        "floor_z": 0.0,
        "wall_h": 2.6,
        "color": "#818cf8",
        "poly": [
          [
            0,
            4.4
          ],
          [
            8.4,
            4.4
          ],
          [
            8.4,
            6.0
          ],
          [
            0,
            6.0
          ]
        ],
        "entities": {
          "light": "light.hallway",
          "climate": "climate.hallway",
          "temp": "sensor.hallway_temp"
        }
      },
      {
        "id": "uf_master",
        "name": "Upper Primary Suite",
        "kind": "bedroom",
        "floor_z": 2.9,
        "wall_h": 2.5,
        "color": "#a78bfa",
        "poly": [
          [
            0,
            0
          ],
          [
            4.6,
            0
          ],
          [
            4.6,
            4.4
          ],
          [
            0,
            4.4
          ]
        ],
        "entities": {
          "light": "light.bedroom",
          "climate": "climate.bedroom",
          "temp": "sensor.bedroom_temp"
        }
      },
      {
        "id": "uf_office",
        "name": "Upper Flex Studio",
        "kind": "office",
        "floor_z": 2.9,
        "wall_h": 2.5,
        "color": "#60a5fa",
        "poly": [
          [
            4.6,
            0
          ],
          [
            8.4,
            0
          ],
          [
            8.4,
            4.4
          ],
          [
            4.6,
            4.4
          ]
        ],
        "entities": {
          "light": "light.office",
          "climate": "climate.office",
          "temp": "sensor.office_temp"
        }
      },
      {
        "id": "uf_bath",
        "name": "Upper Gallery & Bath",
        "kind": "bath",
        "floor_z": 2.9,
        "wall_h": 2.5,
        "color": "#0ea5e9",
        "poly": [
          [
            0,
            4.4
          ],
          [
            8.4,
            4.4
          ],
          [
            8.4,
            6.0
          ],
          [
            0,
            6.0
          ]
        ],
        "entities": {
          "light": "light.bath",
          "climate": "climate.bath",
          "temp": "sensor.bath_temp"
        }
      }
    ],
    "props": [
      {
        "id": "th_sofa",
        "kind": "furniture",
        "label": "Lounge Sofa",
        "x": 0.5,
        "y": 0.65,
        "z": 0.0,
        "w": 2.35,
        "d": 0.92,
        "h": 0.78,
        "color": "#475569"
      },
      {
        "id": "th_coffee",
        "kind": "furniture",
        "label": "Coffee Table",
        "x": 1.15,
        "y": 1.95,
        "z": 0.0,
        "w": 1.15,
        "d": 0.65,
        "h": 0.42,
        "color": "#b45309"
      },
      {
        "id": "th_media",
        "kind": "furniture",
        "label": "TV Wall Unit",
        "x": 0.7,
        "y": 3.72,
        "z": 0.0,
        "w": 2.1,
        "d": 0.45,
        "h": 0.56,
        "color": "#64748b"
      },
      {
        "id": "th_k_counter",
        "kind": "furniture",
        "label": "Kitchen Counter",
        "x": 5.05,
        "y": 0.25,
        "z": 0.0,
        "w": 3.1,
        "d": 0.68,
        "h": 0.9,
        "color": "#334155"
      },
      {
        "id": "th_dining",
        "kind": "furniture",
        "label": "Dining Table",
        "x": 5.45,
        "y": 2.0,
        "z": 0.0,
        "w": 1.95,
        "d": 1.0,
        "h": 0.76,
        "color": "#b45309"
      },
      {
        "id": "th_door",
        "kind": "door",
        "label": "Townhouse Front Door",
        "x": 7.05,
        "y": 5.86,
        "z": 0.0,
        "w": 0.96,
        "d": 0.14,
        "h": 2.15,
        "color": "#f59e0b"
      },
      {
        "id": "th_win_gf",
        "kind": "window",
        "label": "Garden Window",
        "x": 0.85,
        "y": 0.0,
        "z": 0.7,
        "w": 2.6,
        "d": 0.12,
        "h": 1.5,
        "color": "#38bdf8"
      },
      {
        "id": "th_st1",
        "kind": "stair",
        "label": "Stair 1",
        "x": 1.2,
        "y": 4.75,
        "z": 0.0,
        "w": 0.45,
        "d": 1.0,
        "h": 0.36,
        "color": "#a78bfa"
      },
      {
        "id": "th_st2",
        "kind": "stair",
        "label": "Stair 2",
        "x": 1.65,
        "y": 4.75,
        "z": 0.0,
        "w": 0.45,
        "d": 1.0,
        "h": 0.72,
        "color": "#a78bfa"
      },
      {
        "id": "th_st3",
        "kind": "stair",
        "label": "Stair 3",
        "x": 2.1,
        "y": 4.75,
        "z": 0.0,
        "w": 0.45,
        "d": 1.0,
        "h": 1.08,
        "color": "#a78bfa"
      },
      {
        "id": "th_st4",
        "kind": "stair",
        "label": "Stair 4",
        "x": 2.55,
        "y": 4.75,
        "z": 0.0,
        "w": 0.45,
        "d": 1.0,
        "h": 1.45,
        "color": "#a78bfa"
      },
      {
        "id": "th_st5",
        "kind": "stair",
        "label": "Stair 5",
        "x": 3.0,
        "y": 4.75,
        "z": 0.0,
        "w": 0.45,
        "d": 1.0,
        "h": 1.81,
        "color": "#a78bfa"
      },
      {
        "id": "th_st6",
        "kind": "stair",
        "label": "Stair 6",
        "x": 3.45,
        "y": 4.75,
        "z": 0.0,
        "w": 0.45,
        "d": 1.0,
        "h": 2.17,
        "color": "#a78bfa"
      },
      {
        "id": "th_st7",
        "kind": "stair",
        "label": "Stair 7",
        "x": 3.9,
        "y": 4.75,
        "z": 0.0,
        "w": 0.45,
        "d": 1.0,
        "h": 2.53,
        "color": "#a78bfa"
      },
      {
        "id": "th_st8",
        "kind": "stair",
        "label": "Stair 8",
        "x": 4.35,
        "y": 4.75,
        "z": 0.0,
        "w": 0.45,
        "d": 1.0,
        "h": 2.9,
        "color": "#a78bfa"
      },
      {
        "id": "th_bed",
        "kind": "furniture",
        "label": "King Bed",
        "x": 0.85,
        "y": 1.05,
        "z": 2.9,
        "w": 2.1,
        "d": 1.85,
        "h": 0.58,
        "color": "#6366f1"
      },
      {
        "id": "th_wardrobe",
        "kind": "furniture",
        "label": "Master Closet",
        "x": 0.5,
        "y": 3.65,
        "z": 2.9,
        "w": 2.5,
        "d": 0.58,
        "h": 2.05,
        "color": "#475569"
      },
      {
        "id": "th_desk",
        "kind": "furniture",
        "label": "Studio Desk",
        "x": 5.45,
        "y": 0.65,
        "z": 2.9,
        "w": 1.9,
        "d": 0.8,
        "h": 0.76,
        "color": "#b45309"
      },
      {
        "id": "th_shelf",
        "kind": "furniture",
        "label": "Studio Shelf",
        "x": 7.7,
        "y": 1.95,
        "z": 2.9,
        "w": 0.48,
        "d": 1.85,
        "h": 1.85,
        "color": "#64748b"
      },
      {
        "id": "th_tub",
        "kind": "furniture",
        "label": "Upper Soaking Tub",
        "x": 5.95,
        "y": 4.7,
        "z": 2.9,
        "w": 1.75,
        "d": 0.82,
        "h": 0.58,
        "color": "#0284c7"
      },
      {
        "id": "th_win_uf",
        "kind": "window",
        "label": "Upper Panorama",
        "x": 0.85,
        "y": 0.0,
        "z": 3.6,
        "w": 2.6,
        "d": 0.12,
        "h": 1.45,
        "color": "#38bdf8"
      }
    ],
    "devices": [
      {
        "id": "th_radar_gf",
        "kind": "radar",
        "label": "Ground Hall LD2410",
        "room": "gf_hall",
        "x": 7.9,
        "y": 5.15,
        "z": 1.4,
        "entity": "binary_sensor.hallway_radar",
        "yaw_deg": 180,
        "range_m": 3.8,
        "fov_deg": 58
      },
      {
        "id": "th_radar_uf",
        "kind": "radar",
        "label": "Upper Landing mmWave",
        "room": "uf_bath",
        "x": 5.4,
        "y": 5.2,
        "z": 4.3,
        "entity": "binary_sensor.upper_landing_radar",
        "yaw_deg": 225,
        "range_m": 3.4,
        "fov_deg": 62
      },
      {
        "id": "th_door_sensor",
        "kind": "sensor",
        "label": "Front Door Contact",
        "room": "gf_hall",
        "x": 7.5,
        "y": 5.82,
        "z": 1.15,
        "entity": "binary_sensor.front_door"
      },
      {
        "id": "th_spk_gf",
        "kind": "speaker",
        "label": "Lounge Smart Speaker",
        "room": "gf_lounge",
        "x": 2.25,
        "y": 3.85,
        "z": 0.65,
        "entity": "media_player.living_speaker"
      },
      {
        "id": "th_spk_uf",
        "kind": "speaker",
        "label": "Studio Smart Speaker",
        "room": "uf_office",
        "x": 6.4,
        "y": 0.95,
        "z": 3.7,
        "entity": "media_player.office_speaker"
      },
      {
        "id": "th_l_gf_l",
        "kind": "light",
        "label": "Lounge Pendant",
        "room": "gf_lounge",
        "x": 2.3,
        "y": 2.2,
        "z": 2.35,
        "entity": "light.living"
      },
      {
        "id": "th_l_gf_k",
        "kind": "light",
        "label": "Kitchen Linear",
        "room": "gf_kitchen",
        "x": 6.5,
        "y": 2.2,
        "z": 2.35,
        "entity": "light.kitchen"
      },
      {
        "id": "th_l_uf_m",
        "kind": "light",
        "label": "Master Halo",
        "room": "uf_master",
        "x": 2.3,
        "y": 2.15,
        "z": 5.2,
        "entity": "light.bedroom"
      },
      {
        "id": "th_l_uf_o",
        "kind": "light",
        "label": "Office Track",
        "room": "uf_office",
        "x": 6.5,
        "y": 2.15,
        "z": 5.2,
        "entity": "light.office"
      },
      {
        "id": "th_trv_gf",
        "kind": "thermostat",
        "label": "Ground Thermostat",
        "room": "gf_lounge",
        "x": 2.1,
        "y": 0.2,
        "z": 0.55,
        "entity": "climate.living"
      },
      {
        "id": "th_trv_uf",
        "kind": "thermostat",
        "label": "Upper Suite TRV",
        "room": "uf_master",
        "x": 2.1,
        "y": 0.2,
        "z": 3.45,
        "entity": "climate.bedroom"
      },
      {
        "id": "th_washer",
        "kind": "washer",
        "label": "Laundry Unit",
        "room": "uf_bath",
        "x": 7.8,
        "y": 5.2,
        "z": 3.45,
        "entity": "sensor.washer_power"
      }
    ],
    "acoustics": [
      {
        "from": "gf_lounge",
        "to": "gf_kitchen",
        "label": "Open living-dining"
      },
      {
        "from": "gf_lounge",
        "to": "gf_hall",
        "label": "Staircase archway"
      },
      {
        "from": "gf_hall",
        "to": "uf_bath",
        "label": "Open stairwell shaft"
      },
      {
        "from": "uf_bath",
        "to": "uf_master",
        "label": "Upper landing"
      },
      {
        "from": "uf_bath",
        "to": "uf_office",
        "label": "Upper gallery"
      }
    ]
  },
  {
    "id": "scandinavian-bungalow",
    "version": 1,
    "name": "Scandinavian 3-Bed Bungalow",
    "subtitle": "Pro blueprint · 8 rooms · single-story 3-bed + mudroom + patio",
    "units": "m",
    "rooms": [
      {
        "id": "great_room",
        "name": "Great Room & Kitchen",
        "kind": "living",
        "floor_z": 0.0,
        "wall_h": 2.75,
        "color": "#38bdf8",
        "poly": [
          [
            0,
            0
          ],
          [
            6.4,
            0
          ],
          [
            6.4,
            5.4
          ],
          [
            0,
            5.4
          ]
        ],
        "entities": {
          "light": "light.living",
          "climate": "climate.living",
          "temp": "sensor.living_temp"
        }
      },
      {
        "id": "patio",
        "name": "Timber Deck Patio",
        "kind": "balcony",
        "floor_z": -0.15,
        "wall_h": 0.9,
        "color": "#34d399",
        "poly": [
          [
            0,
            5.4
          ],
          [
            6.4,
            5.4
          ],
          [
            6.4,
            8.2
          ],
          [
            0,
            8.2
          ]
        ],
        "entities": {
          "light": "light.patio",
          "climate": "climate.patio",
          "temp": "sensor.patio_temp"
        }
      },
      {
        "id": "mudroom",
        "name": "Nordic Mudroom",
        "kind": "hallway",
        "floor_z": 0.0,
        "wall_h": 2.65,
        "color": "#f59e0b",
        "poly": [
          [
            6.4,
            5.4
          ],
          [
            9.2,
            5.4
          ],
          [
            9.2,
            8.2
          ],
          [
            6.4,
            8.2
          ]
        ],
        "entities": {
          "light": "light.mudroom",
          "climate": "climate.mudroom",
          "temp": "sensor.mudroom_temp"
        }
      },
      {
        "id": "hallway",
        "name": "Bedroom Spine Hall",
        "kind": "hallway",
        "floor_z": 0.0,
        "wall_h": 2.65,
        "color": "#818cf8",
        "poly": [
          [
            6.4,
            3.2
          ],
          [
            11.2,
            3.2
          ],
          [
            11.2,
            5.4
          ],
          [
            6.4,
            5.4
          ]
        ],
        "entities": {
          "light": "light.hallway",
          "climate": "climate.hallway",
          "temp": "sensor.hallway_temp"
        }
      },
      {
        "id": "primary_bed",
        "name": "Primary Bedroom",
        "kind": "bedroom",
        "floor_z": 0.0,
        "wall_h": 2.65,
        "color": "#a78bfa",
        "poly": [
          [
            6.4,
            0
          ],
          [
            10.4,
            0
          ],
          [
            10.4,
            3.2
          ],
          [
            6.4,
            3.2
          ]
        ],
        "entities": {
          "light": "light.bedroom",
          "climate": "climate.bedroom",
          "temp": "sensor.bedroom_temp"
        }
      },
      {
        "id": "bed_2",
        "name": "Bedroom 2",
        "kind": "bedroom",
        "floor_z": 0.0,
        "wall_h": 2.65,
        "color": "#c084fc",
        "poly": [
          [
            10.4,
            0
          ],
          [
            14.0,
            0
          ],
          [
            14.0,
            3.2
          ],
          [
            10.4,
            3.2
          ]
        ],
        "entities": {
          "light": "light.bedroom_2",
          "climate": "climate.bedroom_2",
          "temp": "sensor.bedroom_2_temp"
        }
      },
      {
        "id": "bed_3",
        "name": "Guest / Flex Bed 3",
        "kind": "office",
        "floor_z": 0.0,
        "wall_h": 2.65,
        "color": "#60a5fa",
        "poly": [
          [
            11.2,
            3.2
          ],
          [
            14.0,
            3.2
          ],
          [
            14.0,
            6.4
          ],
          [
            11.2,
            6.4
          ]
        ],
        "entities": {
          "light": "light.office",
          "climate": "climate.office",
          "temp": "sensor.office_temp"
        }
      },
      {
        "id": "bath",
        "name": "Family Bath",
        "kind": "bath",
        "floor_z": 0.0,
        "wall_h": 2.65,
        "color": "#0ea5e9",
        "poly": [
          [
            9.2,
            5.4
          ],
          [
            11.2,
            5.4
          ],
          [
            11.2,
            8.2
          ],
          [
            9.2,
            8.2
          ]
        ],
        "entities": {
          "light": "light.bath",
          "climate": "climate.bath",
          "temp": "sensor.bath_temp"
        }
      }
    ],
    "props": [
      {
        "id": "sb_sofa",
        "kind": "furniture",
        "label": "Corner Sofa",
        "x": 0.45,
        "y": 0.55,
        "z": 0.0,
        "w": 2.75,
        "d": 0.95,
        "h": 0.78,
        "color": "#475569"
      },
      {
        "id": "sb_coffee",
        "kind": "furniture",
        "label": "Birch Coffee Table",
        "x": 1.1,
        "y": 1.85,
        "z": 0.0,
        "w": 1.3,
        "d": 0.75,
        "h": 0.4,
        "color": "#b45309"
      },
      {
        "id": "sb_kitchen",
        "kind": "furniture",
        "label": "Kitchen Counter Run",
        "x": 0.25,
        "y": 4.55,
        "z": 0.0,
        "w": 3.8,
        "d": 0.65,
        "h": 0.9,
        "color": "#334155"
      },
      {
        "id": "sb_island",
        "kind": "furniture",
        "label": "Prep Island",
        "x": 1.2,
        "y": 3.25,
        "z": 0.0,
        "w": 2.1,
        "d": 0.8,
        "h": 0.92,
        "color": "#475569"
      },
      {
        "id": "sb_dining",
        "kind": "furniture",
        "label": "Pine Dining Table",
        "x": 4.15,
        "y": 1.65,
        "z": 0.0,
        "w": 1.85,
        "d": 1.0,
        "h": 0.76,
        "color": "#b45309"
      },
      {
        "id": "sb_patio_tbl",
        "kind": "furniture",
        "label": "Outdoor Lounge Table",
        "x": 1.4,
        "y": 6.15,
        "z": -0.15,
        "w": 2.2,
        "d": 1.05,
        "h": 0.74,
        "color": "#d97706"
      },
      {
        "id": "sb_patio_door",
        "kind": "door",
        "label": "Patio Sliding Glass",
        "x": 2.0,
        "y": 5.3,
        "z": 0.0,
        "w": 2.2,
        "d": 0.14,
        "h": 2.2,
        "color": "#38bdf8"
      },
      {
        "id": "sb_mud_bench",
        "kind": "furniture",
        "label": "Boot Bench & Hooks",
        "x": 6.65,
        "y": 7.5,
        "z": 0.0,
        "w": 1.85,
        "d": 0.5,
        "h": 0.5,
        "color": "#b45309"
      },
      {
        "id": "sb_front_door",
        "kind": "door",
        "label": "Mudroom Entry Door",
        "x": 7.4,
        "y": 8.06,
        "z": 0.0,
        "w": 0.98,
        "d": 0.14,
        "h": 2.15,
        "color": "#f59e0b"
      },
      {
        "id": "sb_bed1",
        "kind": "furniture",
        "label": "King Platform Bed",
        "x": 7.1,
        "y": 0.6,
        "z": 0.0,
        "w": 2.1,
        "d": 1.85,
        "h": 0.56,
        "color": "#6366f1"
      },
      {
        "id": "sb_bed2",
        "kind": "furniture",
        "label": "Queen Bed",
        "x": 11.1,
        "y": 0.65,
        "z": 0.0,
        "w": 1.95,
        "d": 1.65,
        "h": 0.55,
        "color": "#8b5cf6"
      },
      {
        "id": "sb_desk3",
        "kind": "furniture",
        "label": "Study Desk",
        "x": 11.65,
        "y": 5.2,
        "z": 0.0,
        "w": 1.75,
        "d": 0.75,
        "h": 0.75,
        "color": "#b45309"
      },
      {
        "id": "sb_daybed",
        "kind": "furniture",
        "label": "Guest Daybed",
        "x": 11.65,
        "y": 3.45,
        "z": 0.0,
        "w": 1.9,
        "d": 0.95,
        "h": 0.52,
        "color": "#64748b"
      },
      {
        "id": "sb_tub",
        "kind": "furniture",
        "label": "Family Tub",
        "x": 9.35,
        "y": 5.65,
        "z": 0.0,
        "w": 1.65,
        "d": 0.78,
        "h": 0.58,
        "color": "#0284c7"
      },
      {
        "id": "sb_vanity",
        "kind": "furniture",
        "label": "Double Vanity",
        "x": 9.35,
        "y": 7.45,
        "z": 0.0,
        "w": 1.55,
        "d": 0.52,
        "h": 0.85,
        "color": "#64748b"
      },
      {
        "id": "sb_win_s",
        "kind": "window",
        "label": "South Great Window",
        "x": 1.2,
        "y": 0.0,
        "z": 0.65,
        "w": 3.6,
        "d": 0.12,
        "h": 1.65,
        "color": "#38bdf8"
      }
    ],
    "devices": [
      {
        "id": "sb_radar_great",
        "kind": "radar",
        "label": "Great Room LD2450",
        "room": "great_room",
        "x": 6.1,
        "y": 2.7,
        "z": 1.5,
        "entity": "binary_sensor.living_radar",
        "yaw_deg": 180,
        "range_m": 5.0,
        "fov_deg": 85
      },
      {
        "id": "sb_radar_mud",
        "kind": "radar",
        "label": "Mudroom LD2410",
        "room": "mudroom",
        "x": 7.8,
        "y": 7.9,
        "z": 1.45,
        "entity": "binary_sensor.hallway_radar",
        "yaw_deg": 270,
        "range_m": 3.6,
        "fov_deg": 65
      },
      {
        "id": "sb_door_cnt",
        "kind": "sensor",
        "label": "Front Door Contact",
        "room": "mudroom",
        "x": 7.9,
        "y": 8.0,
        "z": 1.15,
        "entity": "binary_sensor.front_door"
      },
      {
        "id": "sb_spk_great",
        "kind": "speaker",
        "label": "Great Room Speaker",
        "room": "great_room",
        "x": 3.2,
        "y": 4.7,
        "z": 1.05,
        "entity": "media_player.living_speaker"
      },
      {
        "id": "sb_spk_bed1",
        "kind": "speaker",
        "label": "Primary Suite Speaker",
        "room": "primary_bed",
        "x": 9.6,
        "y": 0.45,
        "z": 0.65,
        "entity": "media_player.bedroom_speaker"
      },
      {
        "id": "sb_l_great",
        "kind": "light",
        "label": "Great Room Pendants",
        "room": "great_room",
        "x": 3.2,
        "y": 2.7,
        "z": 2.55,
        "entity": "light.living"
      },
      {
        "id": "sb_l_mud",
        "kind": "light",
        "label": "Mudroom Ceiling LED",
        "room": "mudroom",
        "x": 7.8,
        "y": 6.8,
        "z": 2.5,
        "entity": "light.mudroom"
      },
      {
        "id": "sb_l_hall",
        "kind": "light",
        "label": "Spine Hall Spots",
        "room": "hallway",
        "x": 8.8,
        "y": 4.3,
        "z": 2.5,
        "entity": "light.hallway"
      },
      {
        "id": "sb_l_bed1",
        "kind": "light",
        "label": "Primary Ceiling Halo",
        "room": "primary_bed",
        "x": 8.4,
        "y": 1.6,
        "z": 2.5,
        "entity": "light.bedroom"
      },
      {
        "id": "sb_l_bed2",
        "kind": "light",
        "label": "Bed 2 Pendant",
        "room": "bed_2",
        "x": 12.2,
        "y": 1.6,
        "z": 2.5,
        "entity": "light.bedroom_2"
      },
      {
        "id": "sb_l_bed3",
        "kind": "light",
        "label": "Office Lightbar",
        "room": "bed_3",
        "x": 12.6,
        "y": 4.8,
        "z": 2.5,
        "entity": "light.office"
      },
      {
        "id": "sb_trv_great",
        "kind": "thermostat",
        "label": "Great Room Heat Pump",
        "room": "great_room",
        "x": 0.25,
        "y": 2.5,
        "z": 0.6,
        "entity": "climate.living"
      },
      {
        "id": "sb_trv_bed1",
        "kind": "thermostat",
        "label": "Primary Radiator TRV",
        "room": "primary_bed",
        "x": 8.4,
        "y": 0.2,
        "z": 0.55,
        "entity": "climate.bedroom"
      },
      {
        "id": "sb_washer",
        "kind": "washer",
        "label": "Mudroom Heat-Pump Washer",
        "room": "mudroom",
        "x": 8.55,
        "y": 5.75,
        "z": 0.55,
        "entity": "sensor.washer_power"
      }
    ],
    "acoustics": [
      {
        "from": "great_room",
        "to": "hallway",
        "label": "Wide timber portal"
      },
      {
        "from": "great_room",
        "to": "patio",
        "label": "Sliding terrace glass"
      },
      {
        "from": "hallway",
        "to": "mudroom",
        "label": "Mudroom arch"
      },
      {
        "from": "hallway",
        "to": "primary_bed",
        "label": "Bedroom corridor"
      },
      {
        "from": "hallway",
        "to": "bed_3",
        "label": "Office door bleed"
      }
    ]
  },
  {
    "id": "l-shaped-ranch",
    "version": 1,
    "name": "L-Shaped Courtyard Ranch",
    "subtitle": "Pro blueprint · 7 rooms · L-wing layout + courtyard + 2-car garage",
    "units": "m",
    "rooms": [
      {
        "id": "garage",
        "name": "Smart 2-Car Garage",
        "kind": "other",
        "floor_z": 0.0,
        "wall_h": 2.9,
        "color": "#64748b",
        "poly": [
          [
            0,
            6.4
          ],
          [
            5.6,
            6.4
          ],
          [
            5.6,
            11.0
          ],
          [
            0,
            11.0
          ]
        ],
        "entities": {
          "light": "light.garage",
          "climate": "climate.garage",
          "temp": "sensor.garage_temp"
        }
      },
      {
        "id": "kitchen",
        "name": "Chef Kitchen & Dining",
        "kind": "kitchen",
        "floor_z": 0.0,
        "wall_h": 2.75,
        "color": "#2dd4bf",
        "poly": [
          [
            5.6,
            6.4
          ],
          [
            9.6,
            6.4
          ],
          [
            9.6,
            11.0
          ],
          [
            5.6,
            11.0
          ]
        ],
        "entities": {
          "light": "light.kitchen",
          "climate": "climate.kitchen",
          "temp": "sensor.kitchen_temp"
        }
      },
      {
        "id": "great_room",
        "name": "Corner Great Room",
        "kind": "living",
        "floor_z": 0.0,
        "wall_h": 3.0,
        "color": "#38bdf8",
        "poly": [
          [
            9.6,
            6.4
          ],
          [
            15.0,
            6.4
          ],
          [
            15.0,
            11.0
          ],
          [
            9.6,
            11.0
          ]
        ],
        "entities": {
          "light": "light.living",
          "climate": "climate.living",
          "temp": "sensor.living_temp"
        }
      },
      {
        "id": "courtyard",
        "name": "Central Courtyard",
        "kind": "balcony",
        "floor_z": -0.1,
        "wall_h": 0.85,
        "color": "#34d399",
        "poly": [
          [
            3.6,
            0.8
          ],
          [
            9.6,
            0.8
          ],
          [
            9.6,
            6.4
          ],
          [
            3.6,
            6.4
          ]
        ],
        "entities": {
          "light": "light.patio",
          "climate": "climate.patio",
          "temp": "sensor.patio_temp"
        }
      },
      {
        "id": "bath",
        "name": "Wing Bath",
        "kind": "bath",
        "floor_z": 0.0,
        "wall_h": 2.7,
        "color": "#0ea5e9",
        "poly": [
          [
            9.6,
            3.6
          ],
          [
            12.0,
            3.6
          ],
          [
            12.0,
            6.4
          ],
          [
            9.6,
            6.4
          ]
        ],
        "entities": {
          "light": "light.bath",
          "climate": "climate.bath",
          "temp": "sensor.bath_temp"
        }
      },
      {
        "id": "guest_bed",
        "name": "Guest Room",
        "kind": "bedroom",
        "floor_z": 0.0,
        "wall_h": 2.7,
        "color": "#60a5fa",
        "poly": [
          [
            12.0,
            3.6
          ],
          [
            15.0,
            3.6
          ],
          [
            15.0,
            6.4
          ],
          [
            12.0,
            6.4
          ]
        ],
        "entities": {
          "light": "light.office",
          "climate": "climate.office",
          "temp": "sensor.office_temp"
        }
      },
      {
        "id": "primary_suite",
        "name": "Primary Garden Suite",
        "kind": "bedroom",
        "floor_z": 0.0,
        "wall_h": 2.8,
        "color": "#a78bfa",
        "poly": [
          [
            9.6,
            0.0
          ],
          [
            15.0,
            0.0
          ],
          [
            15.0,
            3.6
          ],
          [
            9.6,
            3.6
          ]
        ],
        "entities": {
          "light": "light.bedroom",
          "climate": "climate.bedroom",
          "temp": "sensor.bedroom_temp"
        }
      }
    ],
    "props": [
      {
        "id": "lr_car",
        "kind": "furniture",
        "label": "EV Sedan Bay",
        "x": 0.65,
        "y": 7.15,
        "z": 0.0,
        "w": 4.3,
        "d": 1.95,
        "h": 1.42,
        "color": "#475569"
      },
      {
        "id": "lr_bench",
        "kind": "furniture",
        "label": "Garage Workbench",
        "x": 0.5,
        "y": 10.25,
        "z": 0.0,
        "w": 3.4,
        "d": 0.6,
        "h": 0.9,
        "color": "#b45309"
      },
      {
        "id": "lr_gdoor",
        "kind": "door",
        "label": "Overhead Garage Door",
        "x": 0.0,
        "y": 7.2,
        "z": 0.0,
        "w": 0.16,
        "d": 3.2,
        "h": 2.35,
        "color": "#f59e0b"
      },
      {
        "id": "lr_k_cnt",
        "kind": "furniture",
        "label": "North Kitchen Run",
        "x": 5.9,
        "y": 10.2,
        "z": 0.0,
        "w": 3.45,
        "d": 0.65,
        "h": 0.9,
        "color": "#334155"
      },
      {
        "id": "lr_k_isl",
        "kind": "furniture",
        "label": "Dining Island",
        "x": 6.2,
        "y": 7.8,
        "z": 0.0,
        "w": 2.4,
        "d": 1.0,
        "h": 0.92,
        "color": "#b45309"
      },
      {
        "id": "lr_sofa",
        "kind": "furniture",
        "label": "Sectional Sofa",
        "x": 10.5,
        "y": 9.4,
        "z": 0.0,
        "w": 3.2,
        "d": 1.05,
        "h": 0.8,
        "color": "#475569"
      },
      {
        "id": "lr_coffee",
        "kind": "furniture",
        "label": "Walnut Coffee Table",
        "x": 11.2,
        "y": 7.9,
        "z": 0.0,
        "w": 1.5,
        "d": 0.8,
        "h": 0.42,
        "color": "#b45309"
      },
      {
        "id": "lr_cy_tbl",
        "kind": "furniture",
        "label": "Courtyard Pergola Table",
        "x": 5.2,
        "y": 2.8,
        "z": -0.1,
        "w": 2.4,
        "d": 1.2,
        "h": 0.75,
        "color": "#d97706"
      },
      {
        "id": "lr_tub",
        "kind": "furniture",
        "label": "Deep Soaking Tub",
        "x": 9.8,
        "y": 3.85,
        "z": 0.0,
        "w": 1.75,
        "d": 0.8,
        "h": 0.58,
        "color": "#0284c7"
      },
      {
        "id": "lr_gbed",
        "kind": "furniture",
        "label": "Guest Double Bed",
        "x": 12.4,
        "y": 4.1,
        "z": 0.0,
        "w": 2.1,
        "d": 1.6,
        "h": 0.55,
        "color": "#6366f1"
      },
      {
        "id": "lr_pbed",
        "kind": "furniture",
        "label": "Primary King Bed",
        "x": 11.4,
        "y": 0.85,
        "z": 0.0,
        "w": 2.2,
        "d": 1.95,
        "h": 0.58,
        "color": "#8b5cf6"
      },
      {
        "id": "lr_pward",
        "kind": "furniture",
        "label": "Walk-In Closet Wall",
        "x": 9.85,
        "y": 0.25,
        "z": 0.0,
        "w": 1.1,
        "d": 2.9,
        "h": 2.15,
        "color": "#475569"
      },
      {
        "id": "lr_fdoor",
        "kind": "door",
        "label": "Courtyard Entry Door",
        "x": 8.2,
        "y": 6.4,
        "z": 0.0,
        "w": 1.0,
        "d": 0.14,
        "h": 2.15,
        "color": "#f59e0b"
      },
      {
        "id": "lr_win_gr",
        "kind": "window",
        "label": "Courtyard Glass Wall",
        "x": 10.1,
        "y": 6.4,
        "z": 0.45,
        "w": 3.6,
        "d": 0.12,
        "h": 2.05,
        "color": "#38bdf8"
      }
    ],
    "devices": [
      {
        "id": "lr_radar_gr",
        "kind": "radar",
        "label": "Great Room LD2450",
        "room": "great_room",
        "x": 14.7,
        "y": 8.7,
        "z": 1.5,
        "entity": "binary_sensor.living_radar",
        "yaw_deg": 180,
        "range_m": 4.8,
        "fov_deg": 85
      },
      {
        "id": "lr_radar_gar",
        "kind": "radar",
        "label": "Garage Bay mmWave",
        "room": "garage",
        "x": 5.3,
        "y": 8.7,
        "z": 1.7,
        "entity": "binary_sensor.garage_radar",
        "yaw_deg": 180,
        "range_m": 4.6,
        "fov_deg": 75
      },
      {
        "id": "lr_door_cnt",
        "kind": "sensor",
        "label": "Courtyard Entry Contact",
        "room": "kitchen",
        "x": 8.7,
        "y": 6.52,
        "z": 1.15,
        "entity": "binary_sensor.front_door"
      },
      {
        "id": "lr_gar_cnt",
        "kind": "sensor",
        "label": "Garage Tilt Sensor",
        "room": "garage",
        "x": 0.25,
        "y": 8.8,
        "z": 2.1,
        "entity": "binary_sensor.garage_door"
      },
      {
        "id": "lr_spk_gr",
        "kind": "speaker",
        "label": "Great Room Soundbar",
        "room": "great_room",
        "x": 12.2,
        "y": 6.7,
        "z": 0.85,
        "entity": "media_player.living_speaker"
      },
      {
        "id": "lr_spk_kit",
        "kind": "speaker",
        "label": "Kitchen Counter Speaker",
        "room": "kitchen",
        "x": 7.6,
        "y": 10.45,
        "z": 1.05,
        "entity": "media_player.kitchen_speaker"
      },
      {
        "id": "lr_l_gr",
        "kind": "light",
        "label": "Great Room Chandelier",
        "room": "great_room",
        "x": 12.3,
        "y": 8.7,
        "z": 2.75,
        "entity": "light.living"
      },
      {
        "id": "lr_l_kit",
        "kind": "light",
        "label": "Kitchen Island Drops",
        "room": "kitchen",
        "x": 7.6,
        "y": 8.4,
        "z": 2.55,
        "entity": "light.kitchen"
      },
      {
        "id": "lr_l_gar",
        "kind": "light",
        "label": "Garage Shop LEDs",
        "room": "garage",
        "x": 2.8,
        "y": 8.7,
        "z": 2.75,
        "entity": "light.garage"
      },
      {
        "id": "lr_l_prim",
        "kind": "light",
        "label": "Primary Suite Halo",
        "room": "primary_suite",
        "x": 12.4,
        "y": 1.8,
        "z": 2.6,
        "entity": "light.bedroom"
      },
      {
        "id": "lr_trv_gr",
        "kind": "thermostat",
        "label": "Great Room Zone",
        "room": "great_room",
        "x": 14.75,
        "y": 10.4,
        "z": 1.25,
        "entity": "climate.living"
      },
      {
        "id": "lr_trv_prim",
        "kind": "thermostat",
        "label": "Primary Suite Zone",
        "room": "primary_suite",
        "x": 14.75,
        "y": 1.8,
        "z": 1.25,
        "entity": "climate.bedroom"
      },
      {
        "id": "lr_ev",
        "kind": "washer",
        "label": "EV Wallbox Meter",
        "room": "garage",
        "x": 5.25,
        "y": 10.4,
        "z": 1.2,
        "entity": "sensor.ev_charger_power"
      }
    ],
    "acoustics": [
      {
        "from": "great_room",
        "to": "kitchen",
        "label": "Open ranch living spine"
      },
      {
        "from": "great_room",
        "to": "courtyard",
        "label": "Courtyard folding glass"
      },
      {
        "from": "kitchen",
        "to": "courtyard",
        "label": "Patio pass-through"
      },
      {
        "from": "primary_suite",
        "to": "courtyard",
        "label": "Garden French doors"
      }
    ]
  },
  {
    "id": "modern-duplex",
    "version": 1,
    "name": "Modern Double-Height Duplex",
    "subtitle": "Pro blueprint · 7 rooms · 5.4 m double-height atrium & mezzanine office",
    "units": "m",
    "rooms": [
      {
        "id": "atrium",
        "name": "Double-Height Atrium",
        "kind": "living",
        "floor_z": 0.0,
        "wall_h": 5.4,
        "color": "#38bdf8",
        "poly": [
          [
            0,
            0
          ],
          [
            4.8,
            0
          ],
          [
            4.8,
            4.6
          ],
          [
            0,
            4.6
          ]
        ],
        "entities": {
          "light": "light.living",
          "climate": "climate.living",
          "temp": "sensor.living_temp"
        }
      },
      {
        "id": "kitchen",
        "name": "Ground Chef Kitchen",
        "kind": "kitchen",
        "floor_z": 0.0,
        "wall_h": 2.7,
        "color": "#2dd4bf",
        "poly": [
          [
            4.8,
            0
          ],
          [
            10.0,
            0
          ],
          [
            10.0,
            4.6
          ],
          [
            4.8,
            4.6
          ]
        ],
        "entities": {
          "light": "light.kitchen",
          "climate": "climate.kitchen",
          "temp": "sensor.kitchen_temp"
        }
      },
      {
        "id": "entry",
        "name": "Stair Foyer",
        "kind": "hallway",
        "floor_z": 0.0,
        "wall_h": 2.7,
        "color": "#818cf8",
        "poly": [
          [
            0,
            4.6
          ],
          [
            6.4,
            4.6
          ],
          [
            6.4,
            7.6
          ],
          [
            0,
            7.6
          ]
        ],
        "entities": {
          "light": "light.hallway",
          "climate": "climate.hallway",
          "temp": "sensor.hallway_temp"
        }
      },
      {
        "id": "gf_bath",
        "name": "Guest Powder & Laundry",
        "kind": "bath",
        "floor_z": 0.0,
        "wall_h": 2.7,
        "color": "#0ea5e9",
        "poly": [
          [
            6.4,
            4.6
          ],
          [
            10.0,
            4.6
          ],
          [
            10.0,
            7.6
          ],
          [
            6.4,
            7.6
          ]
        ],
        "entities": {
          "light": "light.bath",
          "climate": "climate.bath",
          "temp": "sensor.bath_temp"
        }
      },
      {
        "id": "mezz_office",
        "name": "Mezzanine Office",
        "kind": "office",
        "floor_z": 2.9,
        "wall_h": 2.5,
        "color": "#60a5fa",
        "poly": [
          [
            4.8,
            0
          ],
          [
            10.0,
            0
          ],
          [
            10.0,
            4.6
          ],
          [
            4.8,
            4.6
          ]
        ],
        "entities": {
          "light": "light.office",
          "climate": "climate.office",
          "temp": "sensor.office_temp"
        }
      },
      {
        "id": "upper_suite",
        "name": "Upper Primary Suite",
        "kind": "bedroom",
        "floor_z": 2.9,
        "wall_h": 2.5,
        "color": "#a78bfa",
        "poly": [
          [
            0,
            4.6
          ],
          [
            6.4,
            4.6
          ],
          [
            6.4,
            7.6
          ],
          [
            0,
            7.6
          ]
        ],
        "entities": {
          "light": "light.bedroom",
          "climate": "climate.bedroom",
          "temp": "sensor.bedroom_temp"
        }
      },
      {
        "id": "upper_bath",
        "name": "Upper En-Suite Spa",
        "kind": "bath",
        "floor_z": 2.9,
        "wall_h": 2.5,
        "color": "#34d399",
        "poly": [
          [
            6.4,
            4.6
          ],
          [
            10.0,
            4.6
          ],
          [
            10.0,
            7.6
          ],
          [
            6.4,
            7.6
          ]
        ],
        "entities": {
          "light": "light.upper_bath",
          "climate": "climate.upper_bath",
          "temp": "sensor.upper_bath_temp"
        }
      }
    ],
    "props": [
      {
        "id": "md_sofa",
        "kind": "furniture",
        "label": "Atrium Sectional",
        "x": 0.55,
        "y": 0.7,
        "z": 0.0,
        "w": 2.8,
        "d": 1.0,
        "h": 0.8,
        "color": "#475569"
      },
      {
        "id": "md_coffee",
        "kind": "furniture",
        "label": "Glass Coffee Table",
        "x": 1.25,
        "y": 2.05,
        "z": 0.0,
        "w": 1.35,
        "d": 0.75,
        "h": 0.4,
        "color": "#b45309"
      },
      {
        "id": "md_win_atr",
        "kind": "window",
        "label": "Double-Height Curtain Wall",
        "x": 0.65,
        "y": 0.0,
        "z": 0.4,
        "w": 3.4,
        "d": 0.14,
        "h": 4.6,
        "color": "#38bdf8"
      },
      {
        "id": "md_k_run",
        "kind": "furniture",
        "label": "Kitchen Wall Counter",
        "x": 5.2,
        "y": 0.25,
        "z": 0.0,
        "w": 4.4,
        "d": 0.68,
        "h": 0.9,
        "color": "#334155"
      },
      {
        "id": "md_k_isl",
        "kind": "furniture",
        "label": "Marble Island",
        "x": 5.7,
        "y": 2.0,
        "z": 0.0,
        "w": 2.7,
        "d": 0.95,
        "h": 0.92,
        "color": "#475569"
      },
      {
        "id": "md_fdoor",
        "kind": "door",
        "label": "Duplex Pivot Door",
        "x": 1.2,
        "y": 7.46,
        "z": 0.0,
        "w": 1.1,
        "d": 0.14,
        "h": 2.3,
        "color": "#f59e0b"
      },
      {
        "id": "md_st1",
        "kind": "stair",
        "label": "Step 1",
        "x": 2.6,
        "y": 5.1,
        "z": 0.0,
        "w": 0.42,
        "d": 1.15,
        "h": 0.36,
        "color": "#a78bfa"
      },
      {
        "id": "md_st2",
        "kind": "stair",
        "label": "Step 2",
        "x": 3.02,
        "y": 5.1,
        "z": 0.0,
        "w": 0.42,
        "d": 1.15,
        "h": 0.72,
        "color": "#a78bfa"
      },
      {
        "id": "md_st3",
        "kind": "stair",
        "label": "Step 3",
        "x": 3.44,
        "y": 5.1,
        "z": 0.0,
        "w": 0.42,
        "d": 1.15,
        "h": 1.08,
        "color": "#a78bfa"
      },
      {
        "id": "md_st4",
        "kind": "stair",
        "label": "Step 4",
        "x": 3.86,
        "y": 5.1,
        "z": 0.0,
        "w": 0.42,
        "d": 1.15,
        "h": 1.45,
        "color": "#a78bfa"
      },
      {
        "id": "md_st5",
        "kind": "stair",
        "label": "Step 5",
        "x": 4.28,
        "y": 5.1,
        "z": 0.0,
        "w": 0.42,
        "d": 1.15,
        "h": 1.81,
        "color": "#a78bfa"
      },
      {
        "id": "md_st6",
        "kind": "stair",
        "label": "Step 6",
        "x": 4.7,
        "y": 5.1,
        "z": 0.0,
        "w": 0.42,
        "d": 1.15,
        "h": 2.17,
        "color": "#a78bfa"
      },
      {
        "id": "md_st7",
        "kind": "stair",
        "label": "Step 7",
        "x": 5.12,
        "y": 5.1,
        "z": 0.0,
        "w": 0.42,
        "d": 1.15,
        "h": 2.53,
        "color": "#a78bfa"
      },
      {
        "id": "md_st8",
        "kind": "stair",
        "label": "Step 8",
        "x": 5.54,
        "y": 5.1,
        "z": 0.0,
        "w": 0.42,
        "d": 1.15,
        "h": 2.9,
        "color": "#a78bfa"
      },
      {
        "id": "md_desk",
        "kind": "furniture",
        "label": "Mezzanine Executive Desk",
        "x": 6.2,
        "y": 1.4,
        "z": 2.9,
        "w": 2.2,
        "d": 0.85,
        "h": 0.76,
        "color": "#b45309"
      },
      {
        "id": "md_books",
        "kind": "furniture",
        "label": "Library Credenza",
        "x": 9.25,
        "y": 0.6,
        "z": 2.9,
        "w": 0.55,
        "d": 3.2,
        "h": 2.0,
        "color": "#64748b"
      },
      {
        "id": "md_bed",
        "kind": "furniture",
        "label": "Primary King Bed",
        "x": 1.2,
        "y": 5.15,
        "z": 2.9,
        "w": 2.15,
        "d": 1.85,
        "h": 0.58,
        "color": "#6366f1"
      },
      {
        "id": "md_closet",
        "kind": "furniture",
        "label": "Suite Wardrobe",
        "x": 4.3,
        "y": 6.9,
        "z": 2.9,
        "w": 1.85,
        "d": 0.55,
        "h": 2.1,
        "color": "#475569"
      },
      {
        "id": "md_tub",
        "kind": "furniture",
        "label": "Freestanding Tub",
        "x": 7.1,
        "y": 5.3,
        "z": 2.9,
        "w": 1.8,
        "d": 0.85,
        "h": 0.6,
        "color": "#0284c7"
      }
    ],
    "devices": [
      {
        "id": "md_radar_atr",
        "kind": "radar",
        "label": "Atrium LD2450 Radar",
        "room": "atrium",
        "x": 4.55,
        "y": 2.3,
        "z": 1.55,
        "entity": "binary_sensor.living_radar",
        "yaw_deg": 180,
        "range_m": 4.4,
        "fov_deg": 85
      },
      {
        "id": "md_radar_mez",
        "kind": "radar",
        "label": "Mezzanine Desk LD2410",
        "room": "mezz_office",
        "x": 9.65,
        "y": 2.0,
        "z": 4.35,
        "entity": "binary_sensor.office_radar",
        "yaw_deg": 180,
        "range_m": 4.0,
        "fov_deg": 70
      },
      {
        "id": "md_door_cnt",
        "kind": "sensor",
        "label": "Pivot Door Contact",
        "room": "entry",
        "x": 1.75,
        "y": 7.4,
        "z": 1.15,
        "entity": "binary_sensor.front_door"
      },
      {
        "id": "md_spk_atr",
        "kind": "speaker",
        "label": "Atrium Architectural Speaker",
        "room": "atrium",
        "x": 2.4,
        "y": 4.3,
        "z": 1.1,
        "entity": "media_player.living_speaker"
      },
      {
        "id": "md_spk_mez",
        "kind": "speaker",
        "label": "Mezzanine Studio Monitor",
        "room": "mezz_office",
        "x": 7.3,
        "y": 1.55,
        "z": 3.7,
        "entity": "media_player.office_speaker"
      },
      {
        "id": "md_l_atr",
        "kind": "light",
        "label": "Atrium Suspended Ring",
        "room": "atrium",
        "x": 2.4,
        "y": 2.3,
        "z": 4.6,
        "entity": "light.living"
      },
      {
        "id": "md_l_kit",
        "kind": "light",
        "label": "Kitchen Linear Pendant",
        "room": "kitchen",
        "x": 7.4,
        "y": 2.3,
        "z": 2.45,
        "entity": "light.kitchen"
      },
      {
        "id": "md_l_mez",
        "kind": "light",
        "label": "Mezzanine Track LED",
        "room": "mezz_office",
        "x": 7.4,
        "y": 2.3,
        "z": 5.25,
        "entity": "light.office"
      },
      {
        "id": "md_l_bed",
        "kind": "light",
        "label": "Upper Suite Halo",
        "room": "upper_suite",
        "x": 3.1,
        "y": 6.1,
        "z": 5.25,
        "entity": "light.bedroom"
      },
      {
        "id": "md_trv_atr",
        "kind": "thermostat",
        "label": "Atrium Radiant Zone",
        "room": "atrium",
        "x": 0.25,
        "y": 2.3,
        "z": 0.6,
        "entity": "climate.living"
      },
      {
        "id": "md_trv_mez",
        "kind": "thermostat",
        "label": "Mezzanine Climate",
        "room": "mezz_office",
        "x": 9.75,
        "y": 3.8,
        "z": 4.1,
        "entity": "climate.office"
      },
      {
        "id": "md_washer",
        "kind": "washer",
        "label": "Laundry Tower",
        "room": "gf_bath",
        "x": 9.1,
        "y": 5.2,
        "z": 0.6,
        "entity": "sensor.washer_power"
      }
    ],
    "acoustics": [
      {
        "from": "atrium",
        "to": "kitchen",
        "label": "Open double-height bay"
      },
      {
        "from": "atrium",
        "to": "mezz_office",
        "label": "Open mezzanine glass rail"
      },
      {
        "from": "atrium",
        "to": "entry",
        "label": "Stairwell gallery"
      },
      {
        "from": "entry",
        "to": "upper_suite",
        "label": "Floating stair landing"
      }
    ]
  },
  {
    "id": "attic-penthouse-loft",
    "version": 1,
    "name": "Attic Penthouse Loft",
    "subtitle": "Pro blueprint · 6 rooms · open penthouse + wrap-around terrace + media room",
    "units": "m",
    "rooms": [
      {
        "id": "salon",
        "name": "Penthouse Salon",
        "kind": "living",
        "floor_z": 0.0,
        "wall_h": 3.2,
        "color": "#38bdf8",
        "poly": [
          [
            0,
            2.4
          ],
          [
            6.4,
            2.4
          ],
          [
            6.4,
            7.6
          ],
          [
            0,
            7.6
          ]
        ],
        "entities": {
          "light": "light.living",
          "climate": "climate.living",
          "temp": "sensor.living_temp"
        }
      },
      {
        "id": "kitchen",
        "name": "Chef's Sky Kitchen",
        "kind": "kitchen",
        "floor_z": 0.0,
        "wall_h": 3.2,
        "color": "#2dd4bf",
        "poly": [
          [
            6.4,
            2.4
          ],
          [
            10.6,
            2.4
          ],
          [
            10.6,
            7.6
          ],
          [
            6.4,
            7.6
          ]
        ],
        "entities": {
          "light": "light.kitchen",
          "climate": "climate.kitchen",
          "temp": "sensor.kitchen_temp"
        }
      },
      {
        "id": "media_room",
        "name": "Acoustic Media Room",
        "kind": "studio",
        "floor_z": 0.0,
        "wall_h": 3.0,
        "color": "#f43f5e",
        "poly": [
          [
            0,
            7.6
          ],
          [
            5.2,
            7.6
          ],
          [
            5.2,
            11.0
          ],
          [
            0,
            11.0
          ]
        ],
        "entities": {
          "light": "light.studio",
          "climate": "climate.studio",
          "temp": "sensor.studio_temp"
        }
      },
      {
        "id": "master_suite",
        "name": "Penthouse Primary Suite",
        "kind": "bedroom",
        "floor_z": 0.0,
        "wall_h": 3.0,
        "color": "#a78bfa",
        "poly": [
          [
            5.2,
            7.6
          ],
          [
            9.6,
            7.6
          ],
          [
            9.6,
            11.0
          ],
          [
            5.2,
            11.0
          ]
        ],
        "entities": {
          "light": "light.bedroom",
          "climate": "climate.bedroom",
          "temp": "sensor.bedroom_temp"
        }
      },
      {
        "id": "spa_bath",
        "name": "Skyline Spa Bath",
        "kind": "bath",
        "floor_z": 0.0,
        "wall_h": 2.9,
        "color": "#0ea5e9",
        "poly": [
          [
            9.6,
            7.6
          ],
          [
            12.4,
            7.6
          ],
          [
            12.4,
            11.0
          ],
          [
            9.6,
            11.0
          ]
        ],
        "entities": {
          "light": "light.bath",
          "climate": "climate.bath",
          "temp": "sensor.bath_temp"
        }
      },
      {
        "id": "roof_terrace",
        "name": "Wrap-Around Roof Terrace",
        "kind": "balcony",
        "floor_z": -0.05,
        "wall_h": 1.1,
        "color": "#34d399",
        "poly": [
          [
            0,
            0
          ],
          [
            12.4,
            0
          ],
          [
            12.4,
            7.6
          ],
          [
            10.6,
            7.6
          ],
          [
            10.6,
            2.4
          ],
          [
            0,
            2.4
          ]
        ],
        "entities": {
          "light": "light.balcony",
          "climate": "climate.balcony",
          "temp": "sensor.balcony_temp"
        }
      }
    ],
    "props": [
      {
        "id": "ph_sofa",
        "kind": "furniture",
        "label": "Designer Low Sofa",
        "x": 0.8,
        "y": 3.6,
        "z": 0.0,
        "w": 3.2,
        "d": 1.05,
        "h": 0.74,
        "color": "#475569"
      },
      {
        "id": "ph_coffee",
        "kind": "furniture",
        "label": "Travertine Table",
        "x": 1.5,
        "y": 5.1,
        "z": 0.0,
        "w": 1.6,
        "d": 0.85,
        "h": 0.38,
        "color": "#d97706"
      },
      {
        "id": "ph_bar",
        "kind": "furniture",
        "label": "Kitchen Stone Island",
        "x": 7.0,
        "y": 4.4,
        "z": 0.0,
        "w": 2.6,
        "d": 1.05,
        "h": 0.92,
        "color": "#334155"
      },
      {
        "id": "ph_k_wall",
        "kind": "furniture",
        "label": "Appliance Cabinetry",
        "x": 6.8,
        "y": 6.85,
        "z": 0.0,
        "w": 3.4,
        "d": 0.65,
        "h": 2.2,
        "color": "#475569"
      },
      {
        "id": "ph_cinema",
        "kind": "furniture",
        "label": "Cinema Lounger",
        "x": 1.2,
        "y": 8.35,
        "z": 0.0,
        "w": 2.75,
        "d": 1.05,
        "h": 0.82,
        "color": "#6366f1"
      },
      {
        "id": "ph_screen",
        "kind": "furniture",
        "label": "120-Inch Acoustic Wall",
        "x": 0.8,
        "y": 10.65,
        "z": 0.0,
        "w": 3.4,
        "d": 0.25,
        "h": 1.95,
        "color": "#1e293b"
      },
      {
        "id": "ph_bed",
        "kind": "furniture",
        "label": "King Canopy Bed",
        "x": 6.2,
        "y": 8.3,
        "z": 0.0,
        "w": 2.2,
        "d": 1.95,
        "h": 0.6,
        "color": "#8b5cf6"
      },
      {
        "id": "ph_tub",
        "kind": "furniture",
        "label": "Panoramic Soaking Tub",
        "x": 10.1,
        "y": 8.2,
        "z": 0.0,
        "w": 1.85,
        "d": 0.9,
        "h": 0.6,
        "color": "#0284c7"
      },
      {
        "id": "ph_lounger1",
        "kind": "furniture",
        "label": "Terrace Sun Lounger",
        "x": 1.2,
        "y": 0.65,
        "z": -0.05,
        "w": 2.1,
        "d": 0.85,
        "h": 0.42,
        "color": "#b45309"
      },
      {
        "id": "ph_outdoor",
        "kind": "furniture",
        "label": "Rooftop Dining Table",
        "x": 6.2,
        "y": 0.6,
        "z": -0.05,
        "w": 2.6,
        "d": 1.05,
        "h": 0.75,
        "color": "#b45309"
      },
      {
        "id": "ph_planter",
        "kind": "furniture",
        "label": "East Terrace Planter",
        "x": 11.15,
        "y": 3.4,
        "z": -0.05,
        "w": 0.85,
        "d": 3.2,
        "h": 0.65,
        "color": "#10b981"
      },
      {
        "id": "ph_slider",
        "kind": "door",
        "label": "Terrace Glass Sliders",
        "x": 2.0,
        "y": 2.4,
        "z": 0.0,
        "w": 3.0,
        "d": 0.14,
        "h": 2.4,
        "color": "#38bdf8"
      },
      {
        "id": "ph_fdoor",
        "kind": "door",
        "label": "Private Lift Lobby Door",
        "x": 5.2,
        "y": 7.6,
        "z": 0.0,
        "w": 0.98,
        "d": 0.14,
        "h": 2.2,
        "color": "#f59e0b"
      }
    ],
    "devices": [
      {
        "id": "ph_radar_sal",
        "kind": "radar",
        "label": "Salon Ceiling LD2450",
        "room": "salon",
        "x": 6.1,
        "y": 5.0,
        "z": 1.6,
        "entity": "binary_sensor.living_radar",
        "yaw_deg": 180,
        "range_m": 5.2,
        "fov_deg": 90
      },
      {
        "id": "ph_radar_med",
        "kind": "radar",
        "label": "Media Room LD2410",
        "room": "media_room",
        "x": 2.6,
        "y": 10.55,
        "z": 1.45,
        "entity": "binary_sensor.studio_radar",
        "yaw_deg": 270,
        "range_m": 3.6,
        "fov_deg": 70
      },
      {
        "id": "ph_door_cnt",
        "kind": "sensor",
        "label": "Terrace Slider Contact",
        "room": "salon",
        "x": 3.5,
        "y": 2.52,
        "z": 1.2,
        "entity": "binary_sensor.front_door"
      },
      {
        "id": "ph_spk_sal",
        "kind": "speaker",
        "label": "Salon Hi-Fi Pair",
        "room": "salon",
        "x": 3.2,
        "y": 7.2,
        "z": 1.05,
        "entity": "media_player.living_speaker"
      },
      {
        "id": "ph_spk_med",
        "kind": "speaker",
        "label": "Atmos Soundbar",
        "room": "media_room",
        "x": 2.5,
        "y": 10.55,
        "z": 0.75,
        "entity": "media_player.studio_speaker"
      },
      {
        "id": "ph_spk_ter",
        "kind": "speaker",
        "label": "Terrace Weather Speaker",
        "room": "roof_terrace",
        "x": 7.4,
        "y": 2.15,
        "z": 1.05,
        "entity": "media_player.patio_speaker"
      },
      {
        "id": "ph_l_sal",
        "kind": "light",
        "label": "Salon Architectural Cove",
        "room": "salon",
        "x": 3.2,
        "y": 5.0,
        "z": 3.05,
        "entity": "light.living"
      },
      {
        "id": "ph_l_kit",
        "kind": "light",
        "label": "Island Linear Glow",
        "room": "kitchen",
        "x": 8.5,
        "y": 5.0,
        "z": 2.95,
        "entity": "light.kitchen"
      },
      {
        "id": "ph_l_med",
        "kind": "light",
        "label": "Media Bias LEDs",
        "room": "media_room",
        "x": 2.6,
        "y": 9.3,
        "z": 2.85,
        "entity": "light.studio"
      },
      {
        "id": "ph_l_bed",
        "kind": "light",
        "label": "Primary Halo",
        "room": "master_suite",
        "x": 7.4,
        "y": 9.3,
        "z": 2.85,
        "entity": "light.bedroom"
      },
      {
        "id": "ph_trv_sal",
        "kind": "thermostat",
        "label": "Penthouse HVAC Zone",
        "room": "salon",
        "x": 0.25,
        "y": 5.0,
        "z": 1.25,
        "entity": "climate.living"
      },
      {
        "id": "ph_trv_med",
        "kind": "thermostat",
        "label": "Media Room Cooling",
        "room": "media_room",
        "x": 0.25,
        "y": 9.2,
        "z": 1.25,
        "entity": "climate.studio"
      }
    ],
    "acoustics": [
      {
        "from": "salon",
        "to": "kitchen",
        "label": "Open penthouse loft"
      },
      {
        "from": "salon",
        "to": "roof_terrace",
        "label": "Retractable glass wall"
      },
      {
        "from": "salon",
        "to": "media_room",
        "label": "Acoustic double door"
      },
      {
        "from": "kitchen",
        "to": "roof_terrace",
        "label": "East terrace slider"
      }
    ]
  },
  {
    "id": "maker-garage-workshop",
    "version": 1,
    "name": "Maker Garage & Solar Workshop",
    "subtitle": "Pro blueprint · 5 bays · 3D print lab, fabrication, solar inverter & EV bay",
    "units": "m",
    "rooms": [
      {
        "id": "ev_solar_bay",
        "name": "EV & Solar Inverter Bay",
        "kind": "other",
        "floor_z": 0.0,
        "wall_h": 3.3,
        "color": "#34d399",
        "poly": [
          [
            0,
            0
          ],
          [
            5.4,
            0
          ],
          [
            5.4,
            6.4
          ],
          [
            0,
            6.4
          ]
        ],
        "entities": {
          "light": "light.garage",
          "climate": "climate.garage",
          "temp": "sensor.garage_temp"
        }
      },
      {
        "id": "fab_bay",
        "name": "CNC & Fabrication Bay",
        "kind": "studio",
        "floor_z": 0.0,
        "wall_h": 3.3,
        "color": "#f59e0b",
        "poly": [
          [
            5.4,
            0
          ],
          [
            11.4,
            0
          ],
          [
            11.4,
            4.2
          ],
          [
            5.4,
            4.2
          ]
        ],
        "entities": {
          "light": "light.workshop",
          "climate": "climate.workshop",
          "temp": "sensor.workshop_temp"
        }
      },
      {
        "id": "print_bay",
        "name": "3D Print & Laser Enclosure",
        "kind": "office",
        "floor_z": 0.0,
        "wall_h": 2.9,
        "color": "#f43f5e",
        "poly": [
          [
            5.4,
            4.2
          ],
          [
            8.8,
            4.2
          ],
          [
            8.8,
            6.4
          ],
          [
            5.4,
            6.4
          ]
        ],
        "entities": {
          "light": "light.print_bay",
          "climate": "climate.print_bay",
          "temp": "sensor.print_bay_temp"
        }
      },
      {
        "id": "elec_lab",
        "name": "Electronics & Soldering Lab",
        "kind": "office",
        "floor_z": 0.0,
        "wall_h": 2.9,
        "color": "#38bdf8",
        "poly": [
          [
            8.8,
            4.2
          ],
          [
            11.4,
            4.2
          ],
          [
            11.4,
            6.4
          ],
          [
            8.8,
            6.4
          ]
        ],
        "entities": {
          "light": "light.office",
          "climate": "climate.office",
          "temp": "sensor.office_temp"
        }
      },
      {
        "id": "utility_bath",
        "name": "Shop Washroom",
        "kind": "bath",
        "floor_z": 0.0,
        "wall_h": 2.8,
        "color": "#0ea5e9",
        "poly": [
          [
            0,
            6.4
          ],
          [
            3.6,
            6.4
          ],
          [
            3.6,
            8.4
          ],
          [
            0,
            8.4
          ]
        ],
        "entities": {
          "light": "light.bath",
          "climate": "climate.bath",
          "temp": "sensor.bath_temp"
        }
      }
    ],
    "props": [
      {
        "id": "mk_ev",
        "kind": "furniture",
        "label": "Electric Vehicle Bay",
        "x": 0.65,
        "y": 1.25,
        "z": 0.0,
        "w": 2.05,
        "d": 4.35,
        "h": 1.48,
        "color": "#475569"
      },
      {
        "id": "mk_battery",
        "kind": "furniture",
        "label": "20kWh LiFePO4 Wall Bank",
        "x": 4.65,
        "y": 1.2,
        "z": 0.0,
        "w": 0.55,
        "d": 2.4,
        "h": 1.85,
        "color": "#10b981"
      },
      {
        "id": "mk_inverter",
        "kind": "furniture",
        "label": "Hybrid Solar Inverter",
        "x": 4.75,
        "y": 4.0,
        "z": 0.0,
        "w": 0.45,
        "d": 1.2,
        "h": 1.4,
        "color": "#059669"
      },
      {
        "id": "mk_gdoor",
        "kind": "door",
        "label": "Insulated Roll-Up Door",
        "x": 0.6,
        "y": 0.0,
        "z": 0.0,
        "w": 3.4,
        "d": 0.16,
        "h": 2.5,
        "color": "#f59e0b"
      },
      {
        "id": "mk_cnc",
        "kind": "furniture",
        "label": "CNC Router Table",
        "x": 6.2,
        "y": 0.55,
        "z": 0.0,
        "w": 2.2,
        "d": 1.35,
        "h": 0.92,
        "color": "#64748b"
      },
      {
        "id": "mk_bench",
        "kind": "furniture",
        "label": "Heavy Assembly Bench",
        "x": 8.95,
        "y": 0.55,
        "z": 0.0,
        "w": 2.1,
        "d": 1.1,
        "h": 0.9,
        "color": "#b45309"
      },
      {
        "id": "mk_tools",
        "kind": "furniture",
        "label": "Rolling Tool Chest",
        "x": 9.6,
        "y": 2.85,
        "z": 0.0,
        "w": 1.45,
        "d": 0.62,
        "h": 1.05,
        "color": "#dc2626"
      },
      {
        "id": "mk_printers",
        "kind": "furniture",
        "label": "4x CoreXY 3D Print Rack",
        "x": 5.65,
        "y": 5.55,
        "z": 0.0,
        "w": 2.75,
        "d": 0.7,
        "h": 1.75,
        "color": "#334155"
      },
      {
        "id": "mk_laser",
        "kind": "furniture",
        "label": "Vented Laser Cutter",
        "x": 5.85,
        "y": 4.45,
        "z": 0.0,
        "w": 1.35,
        "d": 0.8,
        "h": 0.95,
        "color": "#475569"
      },
      {
        "id": "mk_solder",
        "kind": "furniture",
        "label": "ESD Electronics Bench",
        "x": 9.1,
        "y": 5.5,
        "z": 0.0,
        "w": 2.05,
        "d": 0.72,
        "h": 0.85,
        "color": "#b45309"
      },
      {
        "id": "mk_sink",
        "kind": "furniture",
        "label": "Deep Shop Sink",
        "x": 0.35,
        "y": 7.6,
        "z": 0.0,
        "w": 1.25,
        "d": 0.6,
        "h": 0.88,
        "color": "#64748b"
      },
      {
        "id": "mk_side_door",
        "kind": "door",
        "label": "Workshop Side Door",
        "x": 3.9,
        "y": 6.26,
        "z": 0.0,
        "w": 0.96,
        "d": 0.14,
        "h": 2.1,
        "color": "#f59e0b"
      }
    ],
    "devices": [
      {
        "id": "mk_radar_fab",
        "kind": "radar",
        "label": "Fab Bay LD2450",
        "room": "fab_bay",
        "x": 11.1,
        "y": 2.1,
        "z": 1.65,
        "entity": "binary_sensor.workshop_radar",
        "yaw_deg": 180,
        "range_m": 5.2,
        "fov_deg": 85
      },
      {
        "id": "mk_radar_prt",
        "kind": "radar",
        "label": "Print Lab LD2410",
        "room": "print_bay",
        "x": 7.1,
        "y": 4.4,
        "z": 1.5,
        "entity": "binary_sensor.print_bay_radar",
        "yaw_deg": 90,
        "range_m": 2.8,
        "fov_deg": 70
      },
      {
        "id": "mk_door_cnt",
        "kind": "sensor",
        "label": "Garage Roll-Up Contact",
        "room": "ev_solar_bay",
        "x": 2.3,
        "y": 0.25,
        "z": 2.2,
        "entity": "binary_sensor.front_door"
      },
      {
        "id": "mk_spk_fab",
        "kind": "speaker",
        "label": "Shop Rugged Speaker",
        "room": "fab_bay",
        "x": 8.4,
        "y": 3.85,
        "z": 1.4,
        "entity": "media_player.workshop_speaker"
      },
      {
        "id": "mk_l_ev",
        "kind": "light",
        "label": "EV Bay High-Bay LEDs",
        "room": "ev_solar_bay",
        "x": 2.7,
        "y": 3.2,
        "z": 3.1,
        "entity": "light.garage"
      },
      {
        "id": "mk_l_fab",
        "kind": "light",
        "label": "Fab Bay Linear LEDs",
        "room": "fab_bay",
        "x": 8.4,
        "y": 2.1,
        "z": 3.1,
        "entity": "light.workshop"
      },
      {
        "id": "mk_l_prt",
        "kind": "light",
        "label": "Print Enclosure Light",
        "room": "print_bay",
        "x": 7.1,
        "y": 5.3,
        "z": 2.75,
        "entity": "light.print_bay"
      },
      {
        "id": "mk_l_elec",
        "kind": "light",
        "label": "ESD Bench Task Bar",
        "room": "elec_lab",
        "x": 10.1,
        "y": 5.3,
        "z": 2.75,
        "entity": "light.office"
      },
      {
        "id": "mk_trv_fab",
        "kind": "thermostat",
        "label": "Shop Mini-Split HVAC",
        "room": "fab_bay",
        "x": 11.15,
        "y": 3.6,
        "z": 2.1,
        "entity": "climate.workshop"
      },
      {
        "id": "mk_trv_prt",
        "kind": "thermostat",
        "label": "Print Bay Exhaust Temp",
        "room": "print_bay",
        "x": 8.55,
        "y": 5.8,
        "z": 1.6,
        "entity": "climate.print_bay"
      },
      {
        "id": "mk_ev_pwr",
        "kind": "washer",
        "label": "EV Charger + Solar Load",
        "room": "ev_solar_bay",
        "x": 4.9,
        "y": 4.6,
        "z": 1.15,
        "entity": "sensor.ev_charger_power"
      }
    ],
    "acoustics": [
      {
        "from": "ev_solar_bay",
        "to": "fab_bay",
        "label": "Open bay partition"
      },
      {
        "from": "fab_bay",
        "to": "print_bay",
        "label": "Vented acrylic window"
      },
      {
        "from": "fab_bay",
        "to": "elec_lab",
        "label": "Lab doorway"
      }
    ]
  },
  {
    "id": "exec-home-office-suite",
    "version": 1,
    "name": "Executive Studio & Acoustic Suite",
    "subtitle": "Pro blueprint · 5 rooms · podcast booth, dev studio, server closet & lounge",
    "units": "m",
    "rooms": [
      {
        "id": "dev_studio",
        "name": "Main Dev & Edit Studio",
        "kind": "office",
        "floor_z": 0.0,
        "wall_h": 2.85,
        "color": "#38bdf8",
        "poly": [
          [
            0,
            0
          ],
          [
            5.6,
            0
          ],
          [
            5.6,
            4.8
          ],
          [
            0,
            4.8
          ]
        ],
        "entities": {
          "light": "light.office",
          "climate": "climate.office",
          "temp": "sensor.office_temp"
        }
      },
      {
        "id": "podcast_booth",
        "name": "Acoustic Podcast Booth",
        "kind": "studio",
        "floor_z": 0.0,
        "wall_h": 2.85,
        "color": "#a78bfa",
        "poly": [
          [
            5.6,
            0
          ],
          [
            8.8,
            0
          ],
          [
            8.8,
            3.2
          ],
          [
            5.6,
            3.2
          ]
        ],
        "entities": {
          "light": "light.studio",
          "climate": "climate.studio",
          "temp": "sensor.studio_temp"
        }
      },
      {
        "id": "server_closet",
        "name": "Rack & Server Closet",
        "kind": "other",
        "floor_z": 0.0,
        "wall_h": 2.85,
        "color": "#f43f5e",
        "poly": [
          [
            5.6,
            3.2
          ],
          [
            8.8,
            3.2
          ],
          [
            8.8,
            4.8
          ],
          [
            5.6,
            4.8
          ]
        ],
        "entities": {
          "light": "light.server_closet",
          "climate": "climate.server_closet",
          "temp": "sensor.server_closet_temp"
        }
      },
      {
        "id": "client_lounge",
        "name": "Executive Lounge",
        "kind": "living",
        "floor_z": 0.0,
        "wall_h": 2.85,
        "color": "#34d399",
        "poly": [
          [
            0,
            4.8
          ],
          [
            5.6,
            4.8
          ],
          [
            5.6,
            8.0
          ],
          [
            0,
            8.0
          ]
        ],
        "entities": {
          "light": "light.living",
          "climate": "climate.living",
          "temp": "sensor.living_temp"
        }
      },
      {
        "id": "espresso_galley",
        "name": "Espresso Galley",
        "kind": "kitchen",
        "floor_z": 0.0,
        "wall_h": 2.85,
        "color": "#2dd4bf",
        "poly": [
          [
            5.6,
            4.8
          ],
          [
            8.8,
            4.8
          ],
          [
            8.8,
            8.0
          ],
          [
            5.6,
            8.0
          ]
        ],
        "entities": {
          "light": "light.kitchen",
          "climate": "climate.kitchen",
          "temp": "sensor.kitchen_temp"
        }
      }
    ],
    "props": [
      {
        "id": "ex_desk",
        "kind": "furniture",
        "label": "L-Shaped Dev Desk",
        "x": 0.8,
        "y": 0.7,
        "z": 0.0,
        "w": 2.6,
        "d": 0.9,
        "h": 0.76,
        "color": "#b45309"
      },
      {
        "id": "ex_chair",
        "kind": "furniture",
        "label": "Ergonomic Chair",
        "x": 1.85,
        "y": 1.85,
        "z": 0.0,
        "w": 0.65,
        "d": 0.65,
        "h": 1.02,
        "color": "#334155"
      },
      {
        "id": "ex_credenza",
        "kind": "furniture",
        "label": "Studio Gear Credenza",
        "x": 0.35,
        "y": 3.9,
        "z": 0.0,
        "w": 3.2,
        "d": 0.55,
        "h": 0.8,
        "color": "#64748b"
      },
      {
        "id": "ex_pod_tbl",
        "kind": "furniture",
        "label": "Podcast Broadcast Desk",
        "x": 6.3,
        "y": 1.05,
        "z": 0.0,
        "w": 1.8,
        "d": 1.05,
        "h": 0.76,
        "color": "#475569"
      },
      {
        "id": "ex_rack1",
        "kind": "furniture",
        "label": "42U Homelab Rack",
        "x": 6.0,
        "y": 3.45,
        "z": 0.0,
        "w": 0.85,
        "d": 1.05,
        "h": 2.1,
        "color": "#1e293b"
      },
      {
        "id": "ex_rack2",
        "kind": "furniture",
        "label": "UPS & NAS Cabinet",
        "x": 7.1,
        "y": 3.45,
        "z": 0.0,
        "w": 0.85,
        "d": 1.05,
        "h": 1.95,
        "color": "#334155"
      },
      {
        "id": "ex_sofa",
        "kind": "furniture",
        "label": "Lounge Leather Sofa",
        "x": 0.75,
        "y": 6.7,
        "z": 0.0,
        "w": 2.65,
        "d": 0.95,
        "h": 0.78,
        "color": "#475569"
      },
      {
        "id": "ex_coffee",
        "kind": "furniture",
        "label": "Low Oak Table",
        "x": 1.45,
        "y": 5.55,
        "z": 0.0,
        "w": 1.35,
        "d": 0.7,
        "h": 0.42,
        "color": "#b45309"
      },
      {
        "id": "ex_bar",
        "kind": "furniture",
        "label": "Espresso & Brew Bar",
        "x": 6.1,
        "y": 7.15,
        "z": 0.0,
        "w": 2.4,
        "d": 0.65,
        "h": 0.92,
        "color": "#334155"
      },
      {
        "id": "ex_fdoor",
        "kind": "door",
        "label": "Suite Entry Door",
        "x": 4.1,
        "y": 7.86,
        "z": 0.0,
        "w": 0.96,
        "d": 0.14,
        "h": 2.15,
        "color": "#f59e0b"
      },
      {
        "id": "ex_win",
        "kind": "window",
        "label": "North Studio Window",
        "x": 1.1,
        "y": 0.0,
        "z": 0.75,
        "w": 3.2,
        "d": 0.12,
        "h": 1.65,
        "color": "#38bdf8"
      }
    ],
    "devices": [
      {
        "id": "ex_radar_dev",
        "kind": "radar",
        "label": "Dev Desk LD2410",
        "room": "dev_studio",
        "x": 5.3,
        "y": 2.4,
        "z": 1.5,
        "entity": "binary_sensor.office_radar",
        "yaw_deg": 180,
        "range_m": 4.6,
        "fov_deg": 78
      },
      {
        "id": "ex_radar_pod",
        "kind": "radar",
        "label": "Podcast Booth mmWave",
        "room": "podcast_booth",
        "x": 8.55,
        "y": 1.6,
        "z": 1.5,
        "entity": "binary_sensor.studio_radar",
        "yaw_deg": 180,
        "range_m": 2.8,
        "fov_deg": 65
      },
      {
        "id": "ex_door_cnt",
        "kind": "sensor",
        "label": "Suite Entry Contact",
        "room": "client_lounge",
        "x": 4.58,
        "y": 7.78,
        "z": 1.15,
        "entity": "binary_sensor.front_door"
      },
      {
        "id": "ex_spk_dev",
        "kind": "speaker",
        "label": "Nearfield Monitors",
        "room": "dev_studio",
        "x": 2.1,
        "y": 0.85,
        "z": 1.05,
        "entity": "media_player.office_speaker"
      },
      {
        "id": "ex_spk_lng",
        "kind": "speaker",
        "label": "Lounge Hi-Fi Speaker",
        "room": "client_lounge",
        "x": 4.7,
        "y": 5.4,
        "z": 0.95,
        "entity": "media_player.living_speaker"
      },
      {
        "id": "ex_l_dev",
        "kind": "light",
        "label": "Studio Key & Fill Panel",
        "room": "dev_studio",
        "x": 2.8,
        "y": 2.4,
        "z": 2.65,
        "entity": "light.office"
      },
      {
        "id": "ex_l_pod",
        "kind": "light",
        "label": "On-Air RGB Ring",
        "room": "podcast_booth",
        "x": 7.2,
        "y": 1.6,
        "z": 2.6,
        "entity": "light.studio"
      },
      {
        "id": "ex_l_lng",
        "kind": "light",
        "label": "Lounge Warm Track",
        "room": "client_lounge",
        "x": 2.8,
        "y": 6.4,
        "z": 2.65,
        "entity": "light.living"
      },
      {
        "id": "ex_l_gal",
        "kind": "light",
        "label": "Espresso Bar Pendants",
        "room": "espresso_galley",
        "x": 7.2,
        "y": 6.4,
        "z": 2.6,
        "entity": "light.kitchen"
      },
      {
        "id": "ex_trv_dev",
        "kind": "thermostat",
        "label": "Studio Quiet Split",
        "room": "dev_studio",
        "x": 0.25,
        "y": 2.4,
        "z": 1.3,
        "entity": "climate.office"
      },
      {
        "id": "ex_trv_srv",
        "kind": "thermostat",
        "label": "Server Rack Cooling",
        "room": "server_closet",
        "x": 8.55,
        "y": 4.0,
        "z": 1.8,
        "entity": "climate.server_closet"
      },
      {
        "id": "ex_ups",
        "kind": "washer",
        "label": "Homelab Rack Load",
        "room": "server_closet",
        "x": 6.45,
        "y": 3.95,
        "z": 1.1,
        "entity": "sensor.rack_power"
      }
    ],
    "acoustics": [
      {
        "from": "dev_studio",
        "to": "client_lounge",
        "label": "Acoustic glass slider"
      },
      {
        "from": "dev_studio",
        "to": "podcast_booth",
        "label": "STC-52 studio window"
      },
      {
        "from": "client_lounge",
        "to": "espresso_galley",
        "label": "Open hospitality arch"
      },
      {
        "from": "dev_studio",
        "to": "server_closet",
        "label": "Baffled rack vent"
      }
    ]
  },
  {
    "id": "european-altbau-flat",
    "version": 1,
    "name": "European Altbau Flat",
    "subtitle": "Pro blueprint · 7 rooms · classic 3.4 m high-ceiling corridor apartment",
    "units": "m",
    "rooms": [
      {
        "id": "salon",
        "name": "Street Salon",
        "kind": "living",
        "floor_z": 0.0,
        "wall_h": 3.4,
        "color": "#38bdf8",
        "poly": [
          [
            0,
            0
          ],
          [
            4.8,
            0
          ],
          [
            4.8,
            4.6
          ],
          [
            0,
            4.6
          ]
        ],
        "entities": {
          "light": "light.living",
          "climate": "climate.living",
          "temp": "sensor.living_temp"
        }
      },
      {
        "id": "dining_parlor",
        "name": "Dining Parlor",
        "kind": "dining",
        "floor_z": 0.0,
        "wall_h": 3.4,
        "color": "#34d399",
        "poly": [
          [
            4.8,
            0
          ],
          [
            9.2,
            0
          ],
          [
            9.2,
            4.6
          ],
          [
            4.8,
            4.6
          ]
        ],
        "entities": {
          "light": "light.dining",
          "climate": "climate.dining",
          "temp": "sensor.dining_temp"
        }
      },
      {
        "id": "study",
        "name": "Corner Library Study",
        "kind": "office",
        "floor_z": 0.0,
        "wall_h": 3.4,
        "color": "#60a5fa",
        "poly": [
          [
            9.2,
            0
          ],
          [
            13.2,
            0
          ],
          [
            13.2,
            4.6
          ],
          [
            9.2,
            4.6
          ]
        ],
        "entities": {
          "light": "light.office",
          "climate": "climate.office",
          "temp": "sensor.office_temp"
        }
      },
      {
        "id": "corridor",
        "name": "Grand Altbau Corridor",
        "kind": "hallway",
        "floor_z": 0.0,
        "wall_h": 3.4,
        "color": "#818cf8",
        "poly": [
          [
            0,
            4.6
          ],
          [
            13.2,
            4.6
          ],
          [
            13.2,
            6.2
          ],
          [
            0,
            6.2
          ]
        ],
        "entities": {
          "light": "light.hallway",
          "climate": "climate.hallway",
          "temp": "sensor.hallway_temp"
        }
      },
      {
        "id": "kitchen",
        "name": "Courtyard Eat-In Kitchen",
        "kind": "kitchen",
        "floor_z": 0.0,
        "wall_h": 3.4,
        "color": "#2dd4bf",
        "poly": [
          [
            0,
            6.2
          ],
          [
            4.6,
            6.2
          ],
          [
            4.6,
            9.6
          ],
          [
            0,
            9.6
          ]
        ],
        "entities": {
          "light": "light.kitchen",
          "climate": "climate.kitchen",
          "temp": "sensor.kitchen_temp"
        }
      },
      {
        "id": "bath",
        "name": "Tall Altbau Bath",
        "kind": "bath",
        "floor_z": 0.0,
        "wall_h": 3.4,
        "color": "#0ea5e9",
        "poly": [
          [
            4.6,
            6.2
          ],
          [
            7.6,
            6.2
          ],
          [
            7.6,
            9.6
          ],
          [
            4.6,
            9.6
          ]
        ],
        "entities": {
          "light": "light.bath",
          "climate": "climate.bath",
          "temp": "sensor.bath_temp"
        }
      },
      {
        "id": "bedroom",
        "name": "Quiet Courtyard Bedroom",
        "kind": "bedroom",
        "floor_z": 0.0,
        "wall_h": 3.4,
        "color": "#a78bfa",
        "poly": [
          [
            7.6,
            6.2
          ],
          [
            13.2,
            6.2
          ],
          [
            13.2,
            9.6
          ],
          [
            7.6,
            9.6
          ]
        ],
        "entities": {
          "light": "light.bedroom",
          "climate": "climate.bedroom",
          "temp": "sensor.bedroom_temp"
        }
      }
    ],
    "props": [
      {
        "id": "ab_sofa",
        "kind": "furniture",
        "label": "Velvet Altbau Sofa",
        "x": 0.65,
        "y": 1.2,
        "z": 0.0,
        "w": 2.55,
        "d": 0.98,
        "h": 0.8,
        "color": "#475569"
      },
      {
        "id": "ab_coffee",
        "kind": "furniture",
        "label": "Herringbone Coffee Table",
        "x": 1.25,
        "y": 2.5,
        "z": 0.0,
        "w": 1.35,
        "d": 0.72,
        "h": 0.44,
        "color": "#b45309"
      },
      {
        "id": "ab_dining",
        "kind": "furniture",
        "label": "Grand Oak Dining Table",
        "x": 5.65,
        "y": 1.65,
        "z": 0.0,
        "w": 2.6,
        "d": 1.1,
        "h": 0.76,
        "color": "#b45309"
      },
      {
        "id": "ab_desk",
        "kind": "furniture",
        "label": "Library Desk",
        "x": 10.1,
        "y": 1.45,
        "z": 0.0,
        "w": 1.95,
        "d": 0.85,
        "h": 0.76,
        "color": "#b45309"
      },
      {
        "id": "ab_books",
        "kind": "furniture",
        "label": "Floor-to-Ceiling Bookcase",
        "x": 12.6,
        "y": 0.65,
        "z": 0.0,
        "w": 0.45,
        "d": 3.3,
        "h": 2.95,
        "color": "#64748b"
      },
      {
        "id": "ab_k_run",
        "kind": "furniture",
        "label": "Galley Kitchen Run",
        "x": 0.25,
        "y": 8.75,
        "z": 0.0,
        "w": 3.9,
        "d": 0.65,
        "h": 0.9,
        "color": "#334155"
      },
      {
        "id": "ab_k_tbl",
        "kind": "furniture",
        "label": "Breakfast Table",
        "x": 1.2,
        "y": 6.95,
        "z": 0.0,
        "w": 1.5,
        "d": 0.85,
        "h": 0.75,
        "color": "#b45309"
      },
      {
        "id": "ab_tub",
        "kind": "furniture",
        "label": "Clawfoot Tub",
        "x": 4.95,
        "y": 8.45,
        "z": 0.0,
        "w": 1.75,
        "d": 0.8,
        "h": 0.62,
        "color": "#0284c7"
      },
      {
        "id": "ab_vanity",
        "kind": "furniture",
        "label": "Tall Mirror Vanity",
        "x": 5.05,
        "y": 6.5,
        "z": 0.0,
        "w": 1.25,
        "d": 0.5,
        "h": 0.86,
        "color": "#64748b"
      },
      {
        "id": "ab_bed",
        "kind": "furniture",
        "label": "Courtyard King Bed",
        "x": 9.6,
        "y": 7.0,
        "z": 0.0,
        "w": 2.2,
        "d": 1.95,
        "h": 0.58,
        "color": "#6366f1"
      },
      {
        "id": "ab_wardrobe",
        "kind": "furniture",
        "label": "3m Altbau Wardrobe",
        "x": 7.9,
        "y": 6.45,
        "z": 0.0,
        "w": 0.65,
        "d": 2.75,
        "h": 2.65,
        "color": "#475569"
      },
      {
        "id": "ab_fdoor",
        "kind": "door",
        "label": "Double-Leaf Entry Door",
        "x": 0.0,
        "y": 4.9,
        "z": 0.0,
        "w": 0.16,
        "d": 1.05,
        "h": 2.45,
        "color": "#f59e0b"
      },
      {
        "id": "ab_win1",
        "kind": "window",
        "label": "Tall Casement 1",
        "x": 1.2,
        "y": 0.0,
        "z": 0.8,
        "w": 1.9,
        "d": 0.14,
        "h": 2.15,
        "color": "#38bdf8"
      },
      {
        "id": "ab_win2",
        "kind": "window",
        "label": "Tall Casement 2",
        "x": 6.0,
        "y": 0.0,
        "z": 0.8,
        "w": 1.9,
        "d": 0.14,
        "h": 2.15,
        "color": "#38bdf8"
      },
      {
        "id": "ab_win3",
        "kind": "window",
        "label": "Tall Casement 3",
        "x": 10.2,
        "y": 0.0,
        "z": 0.8,
        "w": 1.9,
        "d": 0.14,
        "h": 2.15,
        "color": "#38bdf8"
      }
    ],
    "devices": [
      {
        "id": "ab_radar_cor",
        "kind": "radar",
        "label": "Corridor Spine LD2410",
        "room": "corridor",
        "x": 0.45,
        "y": 5.4,
        "z": 1.55,
        "entity": "binary_sensor.hallway_radar",
        "yaw_deg": 0,
        "range_m": 5.5,
        "fov_deg": 48
      },
      {
        "id": "ab_radar_sal",
        "kind": "radar",
        "label": "Salon Corner mmWave",
        "room": "salon",
        "x": 4.55,
        "y": 0.35,
        "z": 1.5,
        "entity": "binary_sensor.living_radar",
        "yaw_deg": 135,
        "range_m": 4.6,
        "fov_deg": 78
      },
      {
        "id": "ab_door_cnt",
        "kind": "sensor",
        "label": "Altbau Entry Contact",
        "room": "corridor",
        "x": 0.25,
        "y": 5.4,
        "z": 1.25,
        "entity": "binary_sensor.front_door"
      },
      {
        "id": "ab_spk_sal",
        "kind": "speaker",
        "label": "Salon Smart Speaker",
        "room": "salon",
        "x": 2.4,
        "y": 4.25,
        "z": 1.15,
        "entity": "media_player.living_speaker"
      },
      {
        "id": "ab_spk_kit",
        "kind": "speaker",
        "label": "Kitchen Radio Pod",
        "room": "kitchen",
        "x": 2.2,
        "y": 9.1,
        "z": 1.05,
        "entity": "media_player.kitchen_speaker"
      },
      {
        "id": "ab_l_sal",
        "kind": "light",
        "label": "Salon Stucco Chandelier",
        "room": "salon",
        "x": 2.4,
        "y": 2.3,
        "z": 3.05,
        "entity": "light.living"
      },
      {
        "id": "ab_l_din",
        "kind": "light",
        "label": "Dining Parlor Pendant",
        "room": "dining_parlor",
        "x": 7.0,
        "y": 2.3,
        "z": 2.95,
        "entity": "light.dining"
      },
      {
        "id": "ab_l_std",
        "kind": "light",
        "label": "Study Brass Lamp",
        "room": "study",
        "x": 11.2,
        "y": 2.3,
        "z": 3.05,
        "entity": "light.office"
      },
      {
        "id": "ab_l_cor",
        "kind": "light",
        "label": "Corridor Gallery Spots",
        "room": "corridor",
        "x": 6.6,
        "y": 5.4,
        "z": 3.25,
        "entity": "light.hallway"
      },
      {
        "id": "ab_l_kit",
        "kind": "light",
        "label": "Kitchen Ceiling Globe",
        "room": "kitchen",
        "x": 2.3,
        "y": 7.9,
        "z": 3.15,
        "entity": "light.kitchen"
      },
      {
        "id": "ab_l_bed",
        "kind": "light",
        "label": "Bedroom Soft Pendant",
        "room": "bedroom",
        "x": 10.4,
        "y": 7.9,
        "z": 3.1,
        "entity": "light.bedroom"
      },
      {
        "id": "ab_trv_sal",
        "kind": "thermostat",
        "label": "Salon Cast-Iron TRV",
        "room": "salon",
        "x": 2.15,
        "y": 0.22,
        "z": 0.65,
        "entity": "climate.living"
      },
      {
        "id": "ab_trv_din",
        "kind": "thermostat",
        "label": "Parlor Radiator TRV",
        "room": "dining_parlor",
        "x": 6.95,
        "y": 0.22,
        "z": 0.65,
        "entity": "climate.dining"
      },
      {
        "id": "ab_trv_std",
        "kind": "thermostat",
        "label": "Study Radiator TRV",
        "room": "study",
        "x": 11.15,
        "y": 0.22,
        "z": 0.65,
        "entity": "climate.office"
      },
      {
        "id": "ab_trv_bed",
        "kind": "thermostat",
        "label": "Bedroom Radiator TRV",
        "room": "bedroom",
        "x": 10.6,
        "y": 9.38,
        "z": 0.65,
        "entity": "climate.bedroom"
      },
      {
        "id": "ab_washer",
        "kind": "washer",
        "label": "Bath Stacked Washer",
        "room": "bath",
        "x": 6.85,
        "y": 6.75,
        "z": 0.6,
        "entity": "sensor.washer_power"
      }
    ],
    "acoustics": [
      {
        "from": "salon",
        "to": "dining_parlor",
        "label": "Classic Flügeltür double doors"
      },
      {
        "from": "dining_parlor",
        "to": "study",
        "label": "Parlor connecting door"
      },
      {
        "from": "corridor",
        "to": "salon",
        "label": "Corridor spine bleed"
      },
      {
        "from": "corridor",
        "to": "kitchen",
        "label": "Kitchen doorway"
      },
      {
        "from": "corridor",
        "to": "bedroom",
        "label": "Quiet wing door"
      }
    ]
  },
  {
    "id": "courtyard-villa",
    "version": 1,
    "name": "U-Shaped Courtyard Villa",
    "subtitle": "Pro blueprint · 8 rooms · U-wing villa around sunlit courtyard + radiant zones",
    "units": "m",
    "rooms": [
      {
        "id": "living_wing",
        "name": "West Living Pavilion",
        "kind": "living",
        "floor_z": 0.0,
        "wall_h": 3.1,
        "color": "#38bdf8",
        "poly": [
          [
            0,
            0
          ],
          [
            4.4,
            0
          ],
          [
            4.4,
            6.4
          ],
          [
            0,
            6.4
          ]
        ],
        "entities": {
          "light": "light.living",
          "climate": "climate.living",
          "temp": "sensor.living_temp"
        }
      },
      {
        "id": "entry_foyer",
        "name": "Gallery Foyer",
        "kind": "hallway",
        "floor_z": 0.0,
        "wall_h": 2.9,
        "color": "#818cf8",
        "poly": [
          [
            0,
            6.4
          ],
          [
            4.4,
            6.4
          ],
          [
            4.4,
            11.4
          ],
          [
            0,
            11.4
          ]
        ],
        "entities": {
          "light": "light.hallway",
          "climate": "climate.hallway",
          "temp": "sensor.hallway_temp"
        }
      },
      {
        "id": "dining_kitchen",
        "name": "North Dining & Kitchen",
        "kind": "kitchen",
        "floor_z": 0.0,
        "wall_h": 3.0,
        "color": "#2dd4bf",
        "poly": [
          [
            4.4,
            7.2
          ],
          [
            10.6,
            7.2
          ],
          [
            10.6,
            11.4
          ],
          [
            4.4,
            11.4
          ]
        ],
        "entities": {
          "light": "light.kitchen",
          "climate": "climate.kitchen",
          "temp": "sensor.kitchen_temp"
        }
      },
      {
        "id": "courtyard",
        "name": "Inner Courtyard Garden",
        "kind": "balcony",
        "floor_z": -0.1,
        "wall_h": 0.6,
        "color": "#34d399",
        "poly": [
          [
            4.4,
            0.6
          ],
          [
            10.6,
            0.6
          ],
          [
            10.6,
            7.2
          ],
          [
            4.4,
            7.2
          ]
        ],
        "entities": {
          "light": "light.patio",
          "climate": "climate.patio",
          "temp": "sensor.patio_temp"
        }
      },
      {
        "id": "primary_suite",
        "name": "East Primary Suite",
        "kind": "bedroom",
        "floor_z": 0.0,
        "wall_h": 2.9,
        "color": "#a78bfa",
        "poly": [
          [
            10.6,
            0
          ],
          [
            15.0,
            0
          ],
          [
            15.0,
            4.8
          ],
          [
            10.6,
            4.8
          ]
        ],
        "entities": {
          "light": "light.bedroom",
          "climate": "climate.bedroom",
          "temp": "sensor.bedroom_temp"
        }
      },
      {
        "id": "spa_bath",
        "name": "Courtyard Spa Bath",
        "kind": "bath",
        "floor_z": 0.0,
        "wall_h": 2.8,
        "color": "#0ea5e9",
        "poly": [
          [
            10.6,
            4.8
          ],
          [
            15.0,
            4.8
          ],
          [
            15.0,
            7.2
          ],
          [
            10.6,
            7.2
          ]
        ],
        "entities": {
          "light": "light.bath",
          "climate": "climate.bath",
          "temp": "sensor.bath_temp"
        }
      },
      {
        "id": "guest_suite",
        "name": "East Guest Suite",
        "kind": "bedroom",
        "floor_z": 0.0,
        "wall_h": 2.9,
        "color": "#60a5fa",
        "poly": [
          [
            10.6,
            7.2
          ],
          [
            15.0,
            7.2
          ],
          [
            15.0,
            9.8
          ],
          [
            10.6,
            9.8
          ]
        ],
        "entities": {
          "light": "light.office",
          "climate": "climate.office",
          "temp": "sensor.office_temp"
        }
      },
      {
        "id": "utility_mech",
        "name": "Heat-Pump & Manifold Room",
        "kind": "other",
        "floor_z": 0.0,
        "wall_h": 2.8,
        "color": "#f59e0b",
        "poly": [
          [
            10.6,
            9.8
          ],
          [
            15.0,
            9.8
          ],
          [
            15.0,
            11.4
          ],
          [
            10.6,
            11.4
          ]
        ],
        "entities": {
          "light": "light.utility",
          "climate": "climate.utility",
          "temp": "sensor.utility_temp"
        }
      }
    ],
    "props": [
      {
        "id": "cv_sofa",
        "kind": "furniture",
        "label": "Pavilion Sofa",
        "x": 0.6,
        "y": 1.3,
        "z": 0.0,
        "w": 1.05,
        "d": 3.2,
        "h": 0.78,
        "color": "#475569"
      },
      {
        "id": "cv_coffee",
        "kind": "furniture",
        "label": "Stone Coffee Table",
        "x": 2.05,
        "y": 2.15,
        "z": 0.0,
        "w": 0.9,
        "d": 1.65,
        "h": 0.4,
        "color": "#b45309"
      },
      {
        "id": "cv_console",
        "kind": "furniture",
        "label": "Entry Art Bench",
        "x": 0.6,
        "y": 8.2,
        "z": 0.0,
        "w": 0.6,
        "d": 2.2,
        "h": 0.5,
        "color": "#b45309"
      },
      {
        "id": "cv_fdoor",
        "kind": "door",
        "label": "Villa Pivot Entry",
        "x": 1.4,
        "y": 11.26,
        "z": 0.0,
        "w": 1.25,
        "d": 0.14,
        "h": 2.35,
        "color": "#f59e0b"
      },
      {
        "id": "cv_k_run",
        "kind": "furniture",
        "label": "North Chef Counter",
        "x": 4.9,
        "y": 10.55,
        "z": 0.0,
        "w": 5.1,
        "d": 0.68,
        "h": 0.9,
        "color": "#334155"
      },
      {
        "id": "cv_dining",
        "kind": "furniture",
        "label": "8-Seat Courtyard Table",
        "x": 5.6,
        "y": 8.05,
        "z": 0.0,
        "w": 3.2,
        "d": 1.1,
        "h": 0.76,
        "color": "#b45309"
      },
      {
        "id": "cv_pool",
        "kind": "furniture",
        "label": "Reflecting Plunge Basin",
        "x": 5.65,
        "y": 2.2,
        "z": -0.1,
        "w": 3.6,
        "d": 2.6,
        "h": 0.22,
        "color": "#0284c7"
      },
      {
        "id": "cv_pbed",
        "kind": "furniture",
        "label": "Primary King Bed",
        "x": 12.1,
        "y": 1.2,
        "z": 0.0,
        "w": 2.2,
        "d": 2.0,
        "h": 0.58,
        "color": "#6366f1"
      },
      {
        "id": "cv_tub",
        "kind": "furniture",
        "label": "Sunken Stone Bath",
        "x": 11.9,
        "y": 5.3,
        "z": 0.0,
        "w": 2.1,
        "d": 0.95,
        "h": 0.55,
        "color": "#0284c7"
      },
      {
        "id": "cv_gbed",
        "kind": "furniture",
        "label": "Guest Queen Bed",
        "x": 12.0,
        "y": 7.6,
        "z": 0.0,
        "w": 2.1,
        "d": 1.65,
        "h": 0.56,
        "color": "#8b5cf6"
      },
      {
        "id": "cv_hvac",
        "kind": "furniture",
        "label": "Hydronic Heat Pump",
        "x": 11.2,
        "y": 10.15,
        "z": 0.0,
        "w": 1.45,
        "d": 0.95,
        "h": 1.75,
        "color": "#475569"
      },
      {
        "id": "cv_win_w",
        "kind": "window",
        "label": "West Courtyard Glass",
        "x": 4.28,
        "y": 1.2,
        "z": 0.3,
        "w": 0.12,
        "d": 4.4,
        "h": 2.4,
        "color": "#38bdf8"
      },
      {
        "id": "cv_win_n",
        "kind": "window",
        "label": "North Courtyard Glass",
        "x": 5.2,
        "y": 7.2,
        "z": 0.3,
        "w": 4.6,
        "d": 0.12,
        "h": 2.35,
        "color": "#38bdf8"
      },
      {
        "id": "cv_win_e",
        "kind": "window",
        "label": "East Suite Glass",
        "x": 10.6,
        "y": 1.0,
        "z": 0.3,
        "w": 0.12,
        "d": 3.2,
        "h": 2.3,
        "color": "#38bdf8"
      }
    ],
    "devices": [
      {
        "id": "cv_radar_liv",
        "kind": "radar",
        "label": "Living Pavilion LD2450",
        "room": "living_wing",
        "x": 4.1,
        "y": 3.2,
        "z": 1.55,
        "entity": "binary_sensor.living_radar",
        "yaw_deg": 180,
        "range_m": 4.2,
        "fov_deg": 85
      },
      {
        "id": "cv_radar_kit",
        "kind": "radar",
        "label": "Dining Gallery LD2410",
        "room": "dining_kitchen",
        "x": 7.5,
        "y": 11.1,
        "z": 1.55,
        "entity": "binary_sensor.kitchen_radar",
        "yaw_deg": 270,
        "range_m": 4.0,
        "fov_deg": 80
      },
      {
        "id": "cv_door_cnt",
        "kind": "sensor",
        "label": "Villa Pivot Contact",
        "room": "entry_foyer",
        "x": 2.0,
        "y": 11.18,
        "z": 1.2,
        "entity": "binary_sensor.front_door"
      },
      {
        "id": "cv_spk_liv",
        "kind": "speaker",
        "label": "Living Architectural Audio",
        "room": "living_wing",
        "x": 2.2,
        "y": 0.45,
        "z": 0.95,
        "entity": "media_player.living_speaker"
      },
      {
        "id": "cv_spk_kit",
        "kind": "speaker",
        "label": "Gallery Ceiling Speaker",
        "room": "dining_kitchen",
        "x": 7.5,
        "y": 9.3,
        "z": 2.85,
        "entity": "media_player.kitchen_speaker"
      },
      {
        "id": "cv_spk_bed",
        "kind": "speaker",
        "label": "Primary Suite Speaker",
        "room": "primary_suite",
        "x": 14.4,
        "y": 0.7,
        "z": 0.7,
        "entity": "media_player.bedroom_speaker"
      },
      {
        "id": "cv_l_liv",
        "kind": "light",
        "label": "Pavilion Cove LEDs",
        "room": "living_wing",
        "x": 2.2,
        "y": 3.2,
        "z": 2.95,
        "entity": "light.living"
      },
      {
        "id": "cv_l_foy",
        "kind": "light",
        "label": "Foyer Gallery Wash",
        "room": "entry_foyer",
        "x": 2.2,
        "y": 8.9,
        "z": 2.75,
        "entity": "light.hallway"
      },
      {
        "id": "cv_l_kit",
        "kind": "light",
        "label": "Dining Linear Pendant",
        "room": "dining_kitchen",
        "x": 7.5,
        "y": 8.8,
        "z": 2.7,
        "entity": "light.kitchen"
      },
      {
        "id": "cv_l_bed",
        "kind": "light",
        "label": "Primary Halo",
        "room": "primary_suite",
        "x": 12.8,
        "y": 2.4,
        "z": 2.75,
        "entity": "light.bedroom"
      },
      {
        "id": "cv_trv_liv",
        "kind": "thermostat",
        "label": "West Radiant Manifold",
        "room": "living_wing",
        "x": 0.25,
        "y": 3.2,
        "z": 1.25,
        "entity": "climate.living"
      },
      {
        "id": "cv_trv_kit",
        "kind": "thermostat",
        "label": "North Radiant Zone",
        "room": "dining_kitchen",
        "x": 10.3,
        "y": 9.2,
        "z": 1.25,
        "entity": "climate.kitchen"
      },
      {
        "id": "cv_trv_bed",
        "kind": "thermostat",
        "label": "East Suite Radiant",
        "room": "primary_suite",
        "x": 14.75,
        "y": 2.4,
        "z": 1.25,
        "entity": "climate.bedroom"
      },
      {
        "id": "cv_trv_gst",
        "kind": "thermostat",
        "label": "Guest Wing Radiant",
        "room": "guest_suite",
        "x": 14.75,
        "y": 8.4,
        "z": 1.25,
        "entity": "climate.office"
      },
      {
        "id": "cv_hp_pwr",
        "kind": "washer",
        "label": "Heat Pump Power Meter",
        "room": "utility_mech",
        "x": 13.4,
        "y": 10.6,
        "z": 1.0,
        "entity": "sensor.washer_power"
      }
    ],
    "acoustics": [
      {
        "from": "living_wing",
        "to": "entry_foyer",
        "label": "Wide gallery opening"
      },
      {
        "from": "entry_foyer",
        "to": "dining_kitchen",
        "label": "North wing arch"
      },
      {
        "from": "living_wing",
        "to": "courtyard",
        "label": "Courtyard glass sliders"
      },
      {
        "from": "dining_kitchen",
        "to": "courtyard",
        "label": "Alfresco glass doors"
      },
      {
        "from": "primary_suite",
        "to": "courtyard",
        "label": "Quiet courtyard view"
      }
    ]
  },
  {
    "id": "smart-cabin-retreat",
    "version": 1,
    "name": "Off-Grid Smart Timber Cabin",
    "subtitle": "Pro blueprint · 5 zones · woodstove thermal hearth, cedar sauna & solar battery",
    "units": "m",
    "rooms": [
      {
        "id": "great_room",
        "name": "Timber Hearth & Kitchen",
        "kind": "living",
        "floor_z": 0.0,
        "wall_h": 3.1,
        "color": "#f59e0b",
        "poly": [
          [
            0,
            2.2
          ],
          [
            6.4,
            2.2
          ],
          [
            6.4,
            7.0
          ],
          [
            0,
            7.0
          ]
        ],
        "entities": {
          "light": "light.living",
          "climate": "climate.living",
          "temp": "sensor.living_temp"
        }
      },
      {
        "id": "sleeping_nook",
        "name": "Timber Bedroom",
        "kind": "bedroom",
        "floor_z": 0.0,
        "wall_h": 2.8,
        "color": "#a78bfa",
        "poly": [
          [
            6.4,
            2.2
          ],
          [
            10.2,
            2.2
          ],
          [
            10.2,
            5.6
          ],
          [
            6.4,
            5.6
          ]
        ],
        "entities": {
          "light": "light.bedroom",
          "climate": "climate.bedroom",
          "temp": "sensor.bedroom_temp"
        }
      },
      {
        "id": "sauna_bath",
        "name": "Cedar Sauna & Bath",
        "kind": "bath",
        "floor_z": 0.0,
        "wall_h": 2.7,
        "color": "#f43f5e",
        "poly": [
          [
            6.4,
            5.6
          ],
          [
            10.2,
            5.6
          ],
          [
            10.2,
            8.4
          ],
          [
            6.4,
            8.4
          ]
        ],
        "entities": {
          "light": "light.bath",
          "climate": "climate.bath",
          "temp": "sensor.bath_temp"
        }
      },
      {
        "id": "solar_utility",
        "name": "Solar Battery & Mudroom",
        "kind": "other",
        "floor_z": 0.0,
        "wall_h": 2.7,
        "color": "#34d399",
        "poly": [
          [
            0,
            7.0
          ],
          [
            6.4,
            7.0
          ],
          [
            6.4,
            8.4
          ],
          [
            0,
            8.4
          ]
        ],
        "entities": {
          "light": "light.utility",
          "climate": "climate.utility",
          "temp": "sensor.utility_temp"
        }
      },
      {
        "id": "timber_deck",
        "name": "Covered Timber Deck",
        "kind": "balcony",
        "floor_z": -0.15,
        "wall_h": 0.95,
        "color": "#38bdf8",
        "poly": [
          [
            0,
            0
          ],
          [
            10.2,
            0
          ],
          [
            10.2,
            2.2
          ],
          [
            0,
            2.2
          ]
        ],
        "entities": {
          "light": "light.patio",
          "climate": "climate.patio",
          "temp": "sensor.patio_temp"
        }
      }
    ],
    "props": [
      {
        "id": "cb_stove",
        "kind": "furniture",
        "label": "Cast-Iron Woodstove Hearth",
        "x": 2.7,
        "y": 5.85,
        "z": 0.0,
        "w": 1.05,
        "d": 0.9,
        "h": 1.15,
        "color": "#dc2626"
      },
      {
        "id": "cb_sofa",
        "kind": "furniture",
        "label": "Wool Cabin Sofa",
        "x": 0.6,
        "y": 3.3,
        "z": 0.0,
        "w": 2.35,
        "d": 0.95,
        "h": 0.8,
        "color": "#475569"
      },
      {
        "id": "cb_dining",
        "kind": "furniture",
        "label": "Live-Edge Timber Table",
        "x": 4.1,
        "y": 3.15,
        "z": 0.0,
        "w": 1.8,
        "d": 0.95,
        "h": 0.76,
        "color": "#b45309"
      },
      {
        "id": "cb_kitchen",
        "kind": "furniture",
        "label": "Off-Grid Cabin Kitchen",
        "x": 0.25,
        "y": 6.2,
        "z": 0.0,
        "w": 2.1,
        "d": 0.65,
        "h": 0.9,
        "color": "#334155"
      },
      {
        "id": "cb_bed",
        "kind": "furniture",
        "label": "Cedar Platform Bed",
        "x": 7.35,
        "y": 2.9,
        "z": 0.0,
        "w": 2.15,
        "d": 1.8,
        "h": 0.56,
        "color": "#6366f1"
      },
      {
        "id": "cb_sauna",
        "kind": "furniture",
        "label": "Cedar Sauna Benches",
        "x": 8.65,
        "y": 6.0,
        "z": 0.0,
        "w": 1.35,
        "d": 2.1,
        "h": 0.9,
        "color": "#d97706"
      },
      {
        "id": "cb_tub",
        "kind": "furniture",
        "label": "Ofuro Soaking Tub",
        "x": 6.65,
        "y": 6.1,
        "z": 0.0,
        "w": 1.45,
        "d": 0.95,
        "h": 0.68,
        "color": "#0284c7"
      },
      {
        "id": "cb_batt",
        "kind": "furniture",
        "label": "15kWh Solar Battery Bank",
        "x": 0.45,
        "y": 7.25,
        "z": 0.0,
        "w": 1.85,
        "d": 0.55,
        "h": 1.75,
        "color": "#10b981"
      },
      {
        "id": "cb_mppt",
        "kind": "furniture",
        "label": "MPPT Off-Grid Inverter",
        "x": 2.65,
        "y": 7.25,
        "z": 0.0,
        "w": 1.15,
        "d": 0.45,
        "h": 1.35,
        "color": "#059669"
      },
      {
        "id": "cb_deck_tbl",
        "kind": "furniture",
        "label": "Deck Firepit Lounge",
        "x": 2.2,
        "y": 0.55,
        "z": -0.15,
        "w": 2.4,
        "d": 1.0,
        "h": 0.55,
        "color": "#b45309"
      },
      {
        "id": "cb_fdoor",
        "kind": "door",
        "label": "Timber Entry Door",
        "x": 4.7,
        "y": 8.26,
        "z": 0.0,
        "w": 0.96,
        "d": 0.14,
        "h": 2.1,
        "color": "#f59e0b"
      },
      {
        "id": "cb_deck_door",
        "kind": "door",
        "label": "Deck French Doors",
        "x": 1.8,
        "y": 2.2,
        "z": 0.0,
        "w": 1.8,
        "d": 0.14,
        "h": 2.15,
        "color": "#38bdf8"
      },
      {
        "id": "cb_win_s",
        "kind": "window",
        "label": "Forest View Window",
        "x": 4.1,
        "y": 2.2,
        "z": 0.65,
        "w": 1.8,
        "d": 0.12,
        "h": 1.55,
        "color": "#38bdf8"
      }
    ],
    "devices": [
      {
        "id": "cb_radar_gr",
        "kind": "radar",
        "label": "Cabin Hearth LD2410",
        "room": "great_room",
        "x": 6.1,
        "y": 4.6,
        "z": 1.5,
        "entity": "binary_sensor.living_radar",
        "yaw_deg": 180,
        "range_m": 4.8,
        "fov_deg": 85
      },
      {
        "id": "cb_door_cnt",
        "kind": "sensor",
        "label": "Cabin Door Contact",
        "room": "solar_utility",
        "x": 5.18,
        "y": 8.18,
        "z": 1.15,
        "entity": "binary_sensor.front_door"
      },
      {
        "id": "cb_deck_cnt",
        "kind": "sensor",
        "label": "Deck Door Contact",
        "room": "great_room",
        "x": 2.7,
        "y": 2.32,
        "z": 1.2,
        "entity": "binary_sensor.patio_door"
      },
      {
        "id": "cb_spk",
        "kind": "speaker",
        "label": "Cabin Acoustic Speaker",
        "room": "great_room",
        "x": 1.6,
        "y": 6.45,
        "z": 1.05,
        "entity": "media_player.living_speaker"
      },
      {
        "id": "cb_l_gr",
        "kind": "light",
        "label": "Timber Beam Warm LEDs",
        "room": "great_room",
        "x": 3.2,
        "y": 4.6,
        "z": 2.9,
        "entity": "light.living"
      },
      {
        "id": "cb_l_bed",
        "kind": "light",
        "label": "Bedroom Lantern",
        "room": "sleeping_nook",
        "x": 8.3,
        "y": 3.9,
        "z": 2.6,
        "entity": "light.bedroom"
      },
      {
        "id": "cb_l_sau",
        "kind": "light",
        "label": "Sauna Amber Cove",
        "room": "sauna_bath",
        "x": 8.3,
        "y": 7.0,
        "z": 2.5,
        "entity": "light.bath"
      },
      {
        "id": "cb_l_deck",
        "kind": "light",
        "label": "Deck Eave String LEDs",
        "room": "timber_deck",
        "x": 4.8,
        "y": 1.1,
        "z": 2.2,
        "entity": "light.patio"
      },
      {
        "id": "cb_trv_gr",
        "kind": "thermostat",
        "label": "Woodstove Thermal Zone",
        "room": "great_room",
        "x": 3.2,
        "y": 6.6,
        "z": 1.4,
        "entity": "climate.living"
      },
      {
        "id": "cb_trv_sau",
        "kind": "thermostat",
        "label": "Sauna Stove Sensor",
        "room": "sauna_bath",
        "x": 9.6,
        "y": 7.9,
        "z": 1.55,
        "entity": "climate.bath"
      },
      {
        "id": "cb_solar_pwr",
        "kind": "washer",
        "label": "Solar Inverter Telemetry",
        "room": "solar_utility",
        "x": 3.2,
        "y": 7.55,
        "z": 1.1,
        "entity": "sensor.solar_battery_power"
      }
    ],
    "acoustics": [
      {
        "from": "great_room",
        "to": "sleeping_nook",
        "label": "Timber sliding barn door"
      },
      {
        "from": "great_room",
        "to": "timber_deck",
        "label": "Deck French doors"
      },
      {
        "from": "great_room",
        "to": "solar_utility",
        "label": "Mudroom pass-through"
      },
      {
        "from": "sleeping_nook",
        "to": "sauna_bath",
        "label": "Cedar bath pocket door"
      }
    ]
  }
];

  F2T.PRO_BLUEPRINTS = PRO_BLUEPRINTS;

  var existing = Array.isArray(F2T.PRESETS) ? F2T.PRESETS : [];
  var byId = Object.create(null);
  var merged = [];

  // Put Pro blueprints first (replacing any matching starter IDs with Pro editions)
  for (var i = 0; i < PRO_BLUEPRINTS.length; i++) {
    var bp = PRO_BLUEPRINTS[i];
    if (bp && bp.id && !byId[bp.id]) {
      byId[bp.id] = true;
      merged.push(bp);
    }
  }

  // Preserve any additional core presets whose IDs are not already in PRO_BLUEPRINTS
  for (var j = 0; j < existing.length; j++) {
    var ex = existing[j];
    if (ex && ex.id && !byId[ex.id]) {
      byId[ex.id] = true;
      merged.push(ex);
    }
  }

  F2T.PRESETS = merged;
})(typeof window !== "undefined" ? window : globalThis);
