/* Floorplan2Twin Pro — Zero-CDN Pro Suite Engine (window.F2T.Pro)
 * Features:
 *  1. Home Assistant Registry & /api/states Auto-Mapper (EN + DE bilingual fuzzy matcher)
 *  2. 24-Hour Thermal & Occupancy Timeline Replay (built-in sim + HA Recorder JSON/CSV)
 *  3. Expanded 3D Prop Pack (9 architectural & smart-home props)
 *  4. Wall-Tablet Kiosk Export Controls (Kiosk mode, Touch-Lock camera, Night Auto-Dim)
 *
 * Self-initializing IIFE — zero external CDNs, zero telemetry, 100% offline.
 */
(function (global) {
  'use strict';

  var F2T = (global.F2T = global.F2T || {});
  var studio = (F2T._studio = F2T._studio || {
    renderer: null,
    ha: null,
    haOnStateChange: null,
    haOnStatus: null,
    editor: null,
    editorOnChange: null,
    editorOnSelect: null
  });

  // ===========================================================================
  // 1. TRANSPARENT STUDIO HOOKS (captures live instances without touching Core)
  // ===========================================================================
  function installStudioHooks() {
    if (typeof F2T.Renderer3D === 'function' && !F2T.Renderer3D.__f2tProWrapped) {
      var OrigR3D = F2T.Renderer3D;
      var WrappedR3D = function (canvas, opts) {
        var inst = new OrigR3D(canvas, opts);
        studio.renderer = inst;
        return inst;
      };
      WrappedR3D.prototype = OrigR3D.prototype;
      WrappedR3D.__f2tProWrapped = true;
      F2T.Renderer3D = WrappedR3D;
    }

    if (typeof F2T.HAConnector === 'function' && !F2T.HAConnector.__f2tProWrapped) {
      var OrigHA = F2T.HAConnector;
      var WrappedHA = function (opts) {
        var show = opts && typeof opts.onStateChange === 'function' ? opts.onStateChange : null;
        var hooked = {};
        Object.keys(opts || {}).forEach(function (k) { hooked[k] = opts[k]; });
        // While history is replayed over a live connection, live updates must not flicker through
        hooked.onStateChange = function (s) { if (show && !proState.timeline.overLive) show(s); };
        var inst = new OrigHA(hooked);
        // ... and a click in the replayed past must not switch a real light
        inst.toggleRoomLight = function (project, roomId) {
          if (proState.timeline.overLive) {
            showToast('Close the 24h timeline to control lights');
            return;
          }
          return OrigHA.prototype.toggleRoomLight.call(inst, project, roomId);
        };
        studio.ha = inst;
        studio.haOnStateChange = show;
        studio.haOnStatus = opts && typeof opts.onStatus === 'function' ? opts.onStatus : null;
        return inst;
      };
      WrappedHA.prototype = OrigHA.prototype;
      WrappedHA.__f2tProWrapped = true;
      F2T.HAConnector = WrappedHA;
    }

    if (typeof F2T.Editor2D === 'function' && !F2T.Editor2D.__f2tProWrapped) {
      var OrigEd = F2T.Editor2D;
      var WrappedEd = function (canvas, opts) {
        var inst = new OrigEd(canvas, opts);
        studio.editor = inst;
        studio.editorOnChange = opts && typeof opts.onChange === 'function' ? opts.onChange : null;
        studio.editorOnSelect = opts && typeof opts.onSelect === 'function' ? opts.onSelect : null;
        return inst;
      };
      WrappedEd.prototype = OrigEd.prototype;
      WrappedEd.__f2tProWrapped = true;
      F2T.Editor2D = WrappedEd;
    }

    if (F2T.Exporter && typeof F2T.Exporter.buildStandaloneHtml === 'function' && !F2T.Exporter.buildStandaloneHtml.__f2tProWrapped) {
      var origBuild = F2T.Exporter.buildStandaloneHtml;
      var wrappedBuild = function (project, options) {
        var opts = {};
        if (options && typeof options === 'object') {
          Object.keys(options).forEach(function (k) { opts[k] = options[k]; });
        }
        var kCfg = getKioskOptions();
        if (opts.kiosk === undefined) opts.kiosk = kCfg.kiosk;
        if (opts.lockCamera === undefined) opts.lockCamera = kCfg.lockCamera;
        if (opts.nightDim === undefined) opts.nightDim = kCfg.nightDim;
        if (opts.nightStart === undefined) opts.nightStart = kCfg.nightStart;
        if (opts.nightEnd === undefined) opts.nightEnd = kCfg.nightEnd;
        return origBuild.call(this, project, opts);
      };
      wrappedBuild.__f2tProWrapped = true;
      F2T.Exporter.buildStandaloneHtml = wrappedBuild;
    }
  }

  installStudioHooks();

  // ===========================================================================
  // 2. DATA CATALOGS & HELPERS
  // ===========================================================================
  var PROP_CATALOG = [
    { key: 'kitchen_island', label: 'Kitchen Island', icon: '🏝', w: 2.0, d: 0.95, h: 0.92, color: '#cbd5e1', desc: '2.0 × 0.95 m centerpiece counter' },
    { key: 'solar_battery', label: 'Solar Battery Wall', icon: '🔋', w: 0.85, d: 0.25, h: 1.35, color: '#10b981', desc: 'Home energy storage pack' },
    { key: 'ev_wallbox', label: 'EV Wallbox', icon: '⚡', w: 0.40, d: 0.22, h: 0.55, color: '#38bdf8', desc: '11 kW garage charger unit' },
    { key: 'server_rack', label: 'Server Rack', icon: '🖥', w: 0.65, d: 0.85, h: 1.85, color: '#334155', desc: '19" homelab / network cabinet' },
    { key: 'smart_radiator', label: 'Smart Radiator', icon: '🌡', w: 1.15, d: 0.16, h: 0.68, color: '#f97316', desc: 'TRV hydronic panel heater' },
    { key: 'acoustic_panel', label: 'Acoustic Panel', icon: '🎚', w: 1.40, d: 0.12, h: 1.45, color: '#a78bfa', desc: 'Studio sound-absorption baffle' },
    { key: 'standing_desk', label: 'Standing Desk Setup', icon: '🪑', w: 1.50, d: 0.75, h: 1.05, color: '#94a3b8', desc: 'Sit-stand workstation desk' },
    { key: 'floor_lamp', label: 'Floor Lamp', icon: '💡', w: 0.35, d: 0.35, h: 1.70, color: '#fbbf24', desc: 'Ambient architectural uplight' },
    { key: 'indoor_plant', label: 'Indoor Plant', icon: '🌿', w: 0.45, d: 0.45, h: 1.20, color: '#22c55e', desc: 'Potted architectural foliage' }
  ];

  // English + German room alias groups for fuzzy entity matching
  var ROOM_ALIASES = {
    living: ['living', 'lounge', 'salon', 'family', 'great', 'main', 'wohnzimmer', 'wohnbereich', 'wohn', 'stube', 'studio', 'loft'],
    kitchen: ['kitchen', 'kueche', 'kuche', 'koch', 'pantry', 'galley', 'kochnische'],
    dining: ['dining', 'esszimmer', 'essen', 'essbereich', 'dinette', 'alcove'],
    bedroom: ['bedroom', 'master', 'guest', 'sleep', 'schlafzimmer', 'schlafen', 'kinderzimmer', 'gast', 'suite', 'bed'],
    bath: ['bath', 'bathroom', 'wc', 'toilet', 'shower', 'ensuite', 'bad', 'badezimmer', 'dusche', 'gastewc', 'washroom'],
    hallway: ['hall', 'hallway', 'entry', 'foyer', 'corridor', 'landing', 'vestibule', 'flur', 'diele', 'eingang', 'gang', 'treppenhaus', 'corridor'],
    hall: ['hall', 'hallway', 'entry', 'foyer', 'corridor', 'landing', 'vestibule', 'flur', 'diele', 'eingang', 'gang', 'treppenhaus'],
    office: ['office', 'study', 'desk', 'work', 'workspace', 'den', 'buero', 'buro', 'arbeitszimmer', 'homeoffice'],
    balcony: ['balcony', 'terrace', 'patio', 'deck', 'garden', 'balkon', 'terrasse', 'loggia', 'wintergarten'],
    garage: ['garage', 'carport', 'driveway', 'utility', 'laundry', 'basement', 'storage', 'keller', 'hwr', 'hauswirtschaft', 'technik', 'waschkueche'],
    studio: ['studio', 'living', 'loft', 'atelier', 'hobby', 'media']
  };

  // Words that say little about which room it is
  var VAGUE_WORDS = { main: 1, master: 1, suite: 1, work: 1, garden: 1, media: 1, storage: 1, technik: 1, studio: 1, loft: 1, gang: 1, utility: 1 };
  // Words that must match as a whole: "deck" is not "Decke" (ceiling), "work" is not "network"
  var WHOLE_WORDS = { deck: 1, work: 1, main: 1, hall: 1, desk: 1, loft: 1, room: 1, great: 1 };

  var SAMPLE_HA_STATES = [
    { entity_id: 'light.wohnzimmer_decke', state: 'on', attributes: { friendly_name: 'Wohnzimmer Deckenlicht', brightness: 230 } },
    { entity_id: 'climate.wohnzimmer_trv', state: 'heat', attributes: { friendly_name: 'Wohnzimmer Heizung', current_temperature: 21.4, temperature: 21.5, hvac_action: 'heating' } },
    { entity_id: 'sensor.wohnzimmer_temperature', state: '21.4', attributes: { friendly_name: 'Wohnzimmer Temperatur', device_class: 'temperature', unit_of_measurement: '°C' } },
    { entity_id: 'light.kueche_spots', state: 'on', attributes: { friendly_name: 'Küche Spots', brightness: 245 } },
    { entity_id: 'climate.kueche_radiator', state: 'auto', attributes: { friendly_name: 'Küche Thermostat', current_temperature: 22.1, temperature: 21.0, hvac_action: 'idle' } },
    { entity_id: 'sensor.kueche_temp', state: '22.1', attributes: { friendly_name: 'Küche Temperatur', device_class: 'temperature', unit_of_measurement: '°C' } },
    { entity_id: 'light.dining_pendant', state: 'on', attributes: { friendly_name: 'Esszimmer Pendelleuchte', brightness: 200 } },
    { entity_id: 'climate.dining_trv', state: 'auto', attributes: { friendly_name: 'Essbereich Heizung', current_temperature: 21.0, temperature: 21.0, hvac_action: 'idle' } },
    { entity_id: 'sensor.dining_temp', state: '21.0', attributes: { friendly_name: 'Dining Room Temp', device_class: 'temperature', unit_of_measurement: '°C' } },
    { entity_id: 'light.schlafzimmer_main', state: 'off', attributes: { friendly_name: 'Schlafzimmer Licht', brightness: 0 } },
    { entity_id: 'climate.schlafzimmer_trv', state: 'heat', attributes: { friendly_name: 'Schlafzimmer Thermostat', current_temperature: 17.8, temperature: 18.5, hvac_action: 'heating' } },
    { entity_id: 'sensor.schlafzimmer_temp', state: '17.8', attributes: { friendly_name: 'Schlafzimmer Temp', device_class: 'temperature', unit_of_measurement: '°C' } },
    { entity_id: 'light.bad_spiegel', state: 'off', attributes: { friendly_name: 'Badezimmer Spiegel', brightness: 0 } },
    { entity_id: 'climate.bad_heizung', state: 'heat', attributes: { friendly_name: 'Bad Heizkörper', current_temperature: 22.8, temperature: 23.0, hvac_action: 'heating' } },
    { entity_id: 'sensor.bad_temperature', state: '22.8', attributes: { friendly_name: 'Bad Temperatur', device_class: 'temperature', unit_of_measurement: '°C' } },
    { entity_id: 'light.flur_spotlights', state: 'off', attributes: { friendly_name: 'Flur Decke', brightness: 0 } },
    { entity_id: 'climate.flur_radiator', state: 'auto', attributes: { friendly_name: 'Flur Thermostat', current_temperature: 19.5, temperature: 19.5, hvac_action: 'idle' } },
    { entity_id: 'sensor.flur_temp', state: '19.5', attributes: { friendly_name: 'Flur Temp', device_class: 'temperature', unit_of_measurement: '°C' } },
    { entity_id: 'light.buero_desk', state: 'on', attributes: { friendly_name: 'Büro Schreibtisch', brightness: 210 } },
    { entity_id: 'climate.buero_trv', state: 'heat', attributes: { friendly_name: 'Büro Heizung', current_temperature: 19.2, temperature: 20.5, hvac_action: 'heating' } },
    { entity_id: 'sensor.buero_temperature', state: '19.2', attributes: { friendly_name: 'Arbeitszimmer Temp', device_class: 'temperature', unit_of_measurement: '°C' } },
    { entity_id: 'light.balkon_strip', state: 'off', attributes: { friendly_name: 'Balkon LED', brightness: 0 } },
    { entity_id: 'sensor.balkon_temp', state: '14.6', attributes: { friendly_name: 'Balkon Außentemperatur', device_class: 'temperature', unit_of_measurement: '°C' } },
    { entity_id: 'binary_sensor.flur_ld2410_presence', state: 'on', attributes: { friendly_name: 'Flur mmWave Radar', device_class: 'occupancy', distance_m: 1.8 } },
    { entity_id: 'binary_sensor.wohnzimmer_fp2_occupancy', state: 'on', attributes: { friendly_name: 'Wohnzimmer Presence Radar', device_class: 'occupancy', distance_m: 2.3 } },
    { entity_id: 'binary_sensor.eingangstuer_contact', state: 'off', attributes: { friendly_name: 'Eingangstür Front Door', device_class: 'door' } },
    { entity_id: 'media_player.wohnzimmer_sonos', state: 'playing', attributes: { friendly_name: 'Wohnzimmer Speaker', volume_level: 0.35, media_title: 'Nordic Ambient' } },
    { entity_id: 'media_player.kueche_homepod', state: 'idle', attributes: { friendly_name: 'Küche Speaker', volume_level: 0.25 } }
  ];

  var proState = {
    kioskOptions: {
      kiosk: false,
      lockCamera: false,
      nightDim: false,
      nightStart: 22,
      nightEnd: 7
    },
    cachedAreas: {},
    lastMappings: [],
    timeline: {
      source: 'built-in',
      frames: null, // array[96] of { entities, person, summary }
      minute: 18 * 60 + 30, // 18:30 default
      playing: false,
      speedIdx: 1, // 0: 1x, 1: 4x, 2: 12x
      timer: null,
      visible: false,
      entityCount: 0
    }
  };

  var SPEEDS = [
    { label: '1x', ms: 420 },
    { label: '4x', ms: 130 },
    { label: '12x', ms: 45 }
  ];

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(showToast._tid);
    showToast._tid = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  function getActiveProject() {
    if (studio.editor && studio.editor.project) return studio.editor.project;
    if (studio.renderer && studio.renderer.project) return studio.renderer.project;
    return null;
  }

  function syncLiveProject(proj) {
    if (!proj) return;
    if (studio.editor && typeof studio.editor.render === 'function') {
      studio.editor.render();
    }
    if (typeof studio.editorOnChange === 'function') {
      studio.editorOnChange(proj);
    } else {
      if (studio.renderer && typeof studio.renderer.setProject === 'function') studio.renderer.setProject(proj);
      if (studio.ha && typeof studio.ha.setProject === 'function') studio.ha.setProject(proj);
    }
  }

  function foldString(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/ä/g, 'ae')
      .replace(/ö/g, 'oe')
      .replace(/ü/g, 'ue')
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  // "Büro" becomes buero, but Home Assistant itself writes buro into entity ids. Treat both as one word.
  function canon(s) {
    return foldString(s).replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
  }

  function tokenize(s) {
    var f = canon(s);
    if (!f) return [];
    return f.split(/\s+/).filter(Boolean);
  }

  function polyCentroid(poly) {
    if (!Array.isArray(poly) || !poly.length) return [3, 3];
    var sx = 0, sy = 0;
    for (var i = 0; i < poly.length; i++) {
      sx += Number(poly[i][0]) || 0;
      sy += Number(poly[i][1]) || 0;
    }
    return [sx / poly.length, sy / poly.length];
  }

  function formatClock(minute) {
    var m = ((Math.round(Number(minute) || 0) % 1440) + 1440) % 1440;
    var hh = Math.floor(m / 60);
    var mm = m % 60;
    return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  }

  // ===========================================================================
  // 3. HA REGISTRY & /API/STATES AUTO-MAPPER
  // ===========================================================================
  function parseHaInput(input) {
    var parsed = typeof input === 'string' ? JSON.parse(input) : input;
    var entities = [];
    var areasLoaded = 0;

    function ingestAreas(arr) {
      if (!Array.isArray(arr)) return;
      arr.forEach(function (a) {
        if (!a) return;
        var id = a.id || a.area_id;
        if (!id) return;
        var aliases = Array.isArray(a.aliases) ? a.aliases.join(' ') : '';
        proState.cachedAreas[String(id)] = [a.name || id, aliases].filter(Boolean).join(' ');
        areasLoaded++;
      });
    }

    function normalizeEntry(raw) {
      if (!raw || typeof raw !== 'object') return null;
      var eid = raw.entity_id;
      if (!eid || typeof eid !== 'string' || eid.indexOf('.') === -1) return null;
      if (raw.disabled_by) return null;
      var domain = eid.split('.')[0];
      var attrs = raw.attributes || {};
      var friendly = raw.name || attrs.friendly_name || raw.original_name || eid;
      var deviceClass = attrs.device_class || raw.device_class || raw.original_device_class || '';
      var areaId = raw.area_id || attrs.area_id || '';
      var areaName = areaId ? (proState.cachedAreas[areaId] || areaId) : '';
      return {
        entity_id: eid,
        domain: domain,
        friendly_name: String(friendly),
        device_class: String(deviceClass).toLowerCase(),
        area_id: String(areaId),
        area_name: String(areaName),
        state: raw.state,
        attributes: attrs
      };
    }

    if (Array.isArray(parsed)) {
      parsed.forEach(function (item) {
        var n = normalizeEntry(item);
        if (n) entities.push(n);
      });
    } else if (parsed && typeof parsed === 'object') {
      // Handle .storage/core.area_registry
      if (parsed.key === 'core.area_registry' && parsed.data && Array.isArray(parsed.data.areas)) {
        ingestAreas(parsed.data.areas);
      } else if (parsed.data && Array.isArray(parsed.data.areas)) {
        ingestAreas(parsed.data.areas);
      }
      if (Array.isArray(parsed.areas)) ingestAreas(parsed.areas);
      if (parsed.area_registry && parsed.area_registry.data && Array.isArray(parsed.area_registry.data.areas)) {
        ingestAreas(parsed.area_registry.data.areas);
      }

      // Handle .storage/core.entity_registry
      var entList = null;
      if (parsed.key === 'core.entity_registry' && parsed.data && Array.isArray(parsed.data.entities)) {
        entList = parsed.data.entities;
      } else if (parsed.entity_registry && parsed.entity_registry.data && Array.isArray(parsed.entity_registry.data.entities)) {
        entList = parsed.entity_registry.data.entities;
      } else if (parsed.data && Array.isArray(parsed.data.entities)) {
        entList = parsed.data.entities;
      } else if (Array.isArray(parsed.entities)) {
        entList = parsed.entities;
      } else if (Array.isArray(parsed.states)) {
        entList = parsed.states;
      }
      if (Array.isArray(entList)) {
        entList.forEach(function (item) {
          var n = normalizeEntry(item);
          if (n) entities.push(n);
        });
      }
    }

    return { entities: entities, areasLoaded: areasLoaded };
  }

  function isTempSensor(ent) {
    if (ent.domain !== 'sensor') return false;
    if (ent.device_class === 'temperature') return true;
    var text = foldString(ent.entity_id + ' ' + ent.friendly_name);
    var unit = String((ent.attributes && ent.attributes.unit_of_measurement) || '');
    return /\b(temp|temperature|temperatur)\b/.test(text) || /temp/.test(ent.entity_id.toLowerCase()) || unit === '°C' || unit === '°F';
  }

  function isRadarSensor(ent) {
    if (ent.domain !== 'binary_sensor') return false;
    if (ent.device_class === 'occupancy' || ent.device_class === 'presence' || ent.device_class === 'motion') return true;
    var text = foldString(ent.entity_id + ' ' + ent.friendly_name);
    return /(radar|mmwave|ld2410|ld2450|fp2|presence|praesenz|anwesenheit|occupancy|motion|bewegung)/.test(text);
  }

  function isDoorSensor(ent) {
    if (ent.domain !== 'binary_sensor') return false;
    if (ent.device_class === 'door' || ent.device_class === 'opening' || ent.device_class === 'window') return true;
    var text = foldString(ent.entity_id + ' ' + ent.friendly_name);
    return /(door|tuer|tur|entry|eingang|haustuer|window|fenster|contact|kontakt)/.test(text);
  }

  function getRoomSearchKeywords(room) {
    var tokens = {};
    tokenize(room.id + ' ' + room.name).forEach(function (t) {
      if (!/^(room|zimmer|raum|smart|home|the|and|und|\d+)$/.test(t)) tokens[t] = 3; // "Guest Room" is not "Dining Room"
    });
    tokenize(room.kind).forEach(function (t) { tokens[t] = Math.max(tokens[t] || 0, 2); });
    var kindKey = foldString(room.kind || '');
    // A freshly drawn room has the kind "living", so for that kind the room name decides
    var nameToks = tokenize(room.name + ' ' + room.id);
    var groups = [];
    if (!ROOM_ALIASES[kindKey] || kindKey === 'living' || kindKey === 'studio') {
      groups = Object.keys(ROOM_ALIASES).filter(function (grp) {
        return ROOM_ALIASES[grp].some(function (a) {
          a = canon(a);
          return !VAGUE_WORDS[a] && nameToks.some(function (nt) { return nt === a || (a.length >= 4 && nt.indexOf(a) === 0); });
        });
      });
    }
    if (!groups.length && ROOM_ALIASES[kindKey]) groups = [kindKey];
    groups.forEach(function (grp) {
      ROOM_ALIASES[grp].forEach(function (a) { a = canon(a); tokens[a] = Math.max(tokens[a] || 0, 2); });
    });
    return tokens;
  }

  function scoreEntityForTarget(ent, kwMap, extraTokens) {
    var entSlug = ent.entity_id.split('.').slice(1).join('.');
    var entToks = tokenize(entSlug + ' ' + ent.friendly_name + ' ' + ent.area_id + ' ' + ent.area_name);
    var entFold = canon(entSlug + ' ' + ent.friendly_name + ' ' + ent.area_id + ' ' + ent.area_name);
    if (!entToks.length) return { score: 0, reason: '' };

    var score = 0;
    var reasons = [];

    Object.keys(kwMap).forEach(function (kw) {
      if (kw.length < 2) return;
      var w = kwMap[kw];
      if (entToks.indexOf(kw) !== -1) {
        score += w * 18;
        if (reasons.length < 2) reasons.push(kw);
      } else if (kw.length >= 4 && !WHOLE_WORDS[kw] && entFold.indexOf(kw) !== -1) {
        score += w * 12;
        if (reasons.length < 2) reasons.push('~' + kw);
      }
    });

    if (Array.isArray(extraTokens)) {
      extraTokens.forEach(function (et) {
        if (et.length >= 3 && entToks.indexOf(et) !== -1) {
          score += 14;
          if (reasons.length < 3) reasons.push(et);
        }
      });
    }

    // Bonus for explicit area match
    if (ent.area_name || ent.area_id) {
      var areaToks = tokenize(ent.area_name + ' ' + ent.area_id);
      var areaMatch = areaToks.some(function (at) { return !!kwMap[at]; });
      if (areaMatch) {
        score += 24;
        reasons.unshift('area:' + (ent.area_name || ent.area_id));
      }
    }

    var confidence = Math.min(99, Math.round(score));
    return { score: score, confidence: confidence, reason: reasons.join(', ') };
  }

  function autoMapEntities(jsonOrData, projectOverride) {
    var proj = projectOverride || getActiveProject();
    if (!proj) {
      return { mappings: [], stats: { parsedEntities: 0, matched: 0, areasLoaded: 0 }, areasLoaded: 0 };
    }
    var parsed = parseHaInput(jsonOrData);
    var entities = parsed.entities;
    var mappings = [];
    var used = {};

    function pickBest(candidates, kwMap, extraTokens, minScore) {
      var best = null;
      for (var i = 0; i < candidates.length; i++) {
        var ent = candidates[i];
        if (used[ent.entity_id]) continue;
        var res = scoreEntityForTarget(ent, kwMap, extraTokens);
        if (res.score >= (minScore || 20) && (!best || res.score > best.score)) {
          best = { entity: ent, score: res.score, confidence: res.confidence, reason: res.reason };
        }
      }
      if (best) used[best.entity.entity_id] = true;
      return best;
    }

    var lights = entities.filter(function (e) { return e.domain === 'light'; });
    var climates = entities.filter(function (e) { return e.domain === 'climate'; });
    var temps = entities.filter(isTempSensor);
    var radars = entities.filter(isRadarSensor);
    var doors = entities.filter(isDoorSensor);
    var speakers = entities.filter(function (e) { return e.domain === 'media_player'; });

    var roomById = {};
    var rooms = proj.rooms || [];
    var keywords = rooms.map(getRoomSearchKeywords);
    rooms.forEach(function (room) { roomById[room.id] = room; });

    // Score every room against every entity and hand out the best pairs first.
    // Going room by room would let the first bedroom take the entity of the second one.
    var picks = {};
    [['light', lights], ['climate', climates], ['temp', temps]].forEach(function (pool) {
      var slot = pool[0], pairs = [], done = {};
      rooms.forEach(function (room, ri) {
        pool[1].forEach(function (ent) {
          var res = scoreEntityForTarget(ent, keywords[ri], null);
          if (res.score >= 20) pairs.push({ ri: ri, ent: ent, res: res });
        });
      });
      pairs.sort(function (x, y) { return y.res.score - x.res.score; });
      pairs.forEach(function (p) {
        if (done[p.ri] || used[p.ent.entity_id]) return;
        done[p.ri] = used[p.ent.entity_id] = true;
        picks[p.ri + slot] = p;
      });
    });
    rooms.forEach(function (room, ri) {
      ['light', 'climate', 'temp'].forEach(function (slot) {
        var p = picks[ri + slot];
        if (!p) return;
        mappings.push({
          checked: true,
          targetType: 'room',
          targetId: room.id,
          targetLabel: room.name,
          slot: slot,
          currentEntity: (room.entities || {})[slot] || '',
          proposedEntity: p.ent.entity_id,
          friendlyName: p.ent.friendly_name,
          confidence: p.res.confidence,
          reason: p.res.reason
        });
      });
    });

    (proj.devices || []).forEach(function (dev) {
      var refRoom = dev.room && roomById[dev.room] ? roomById[dev.room] : null;
      var kw = refRoom ? getRoomSearchKeywords(refRoom) : {};
      var extra = tokenize((dev.label || '') + ' ' + (dev.id || '') + ' ' + (dev.room || ''));
      extra.forEach(function (t) { kw[t] = Math.max(kw[t] || 0, 2); });

      var pool = null;
      var slot = dev.kind;
      if (dev.kind === 'radar') {
        pool = radars;
      } else if (dev.kind === 'speaker') {
        pool = speakers;
      } else if (dev.kind === 'sensor') {
        pool = doors.length ? doors : radars;
        slot = 'door';
      } else if (dev.kind === 'light') {
        pool = lights;
      } else if (dev.kind === 'thermostat') {
        pool = climates;
      }
      if (!pool || !pool.length) return;

      var mDev = pickBest(pool, kw, extra, 16);
      // Fallback for single door sensor when room didn't match directly
      if (!mDev && dev.kind === 'sensor' && doors.length) {
        var unusedDoor = doors.find(function (d) { return !used[d.entity_id]; });
        if (unusedDoor) {
          used[unusedDoor.entity_id] = true;
          mDev = { entity: unusedDoor, score: 65, confidence: 72, reason: 'door sensor' };
        }
      }
      if (mDev) {
        mappings.push({
          checked: true,
          targetType: 'device',
          targetId: dev.id,
          targetLabel: dev.label || dev.id,
          slot: slot,
          currentEntity: dev.entity || '',
          proposedEntity: mDev.entity.entity_id,
          friendlyName: mDev.entity.friendly_name,
          confidence: mDev.confidence,
          reason: mDev.reason
        });
      }
    });

    proState.lastMappings = mappings;
    renderMapperTable(mappings, parsed.entities.length, parsed.areasLoaded);

    return {
      mappings: mappings,
      areasLoaded: parsed.areasLoaded,
      stats: {
        parsedEntities: parsed.entities.length,
        matched: mappings.length,
        areasLoaded: parsed.areasLoaded
      }
    };
  }

  function applyMappings(mappingsList, projectOverride) {
    var proj = projectOverride || getActiveProject();
    var list = Array.isArray(mappingsList) ? mappingsList : proState.lastMappings;
    if (!proj || !Array.isArray(list) || !list.length) return 0;

    if (studio.editor && typeof studio.editor.pushUndo === 'function' && !projectOverride) {
      studio.editor.pushUndo();
    }

    var applied = 0;
    var datalist = document.getElementById('haEntitiesList');
    var existingOpts = {};
    if (datalist) {
      Array.prototype.forEach.call(datalist.options || [], function (o) { existingOpts[o.value] = true; });
    }

    list.forEach(function (m) {
      if (!m || m.checked === false || !m.proposedEntity) return;
      if (m.targetType === 'room') {
        var room = (proj.rooms || []).find(function (r) { return r.id === m.targetId; });
        if (room) {
          room.entities = room.entities || { light: '', climate: '', temp: '' };
          room.entities[m.slot] = m.proposedEntity;
          applied++;
        }
      } else if (m.targetType === 'device') {
        var dev = (proj.devices || []).find(function (d) { return d.id === m.targetId; });
        if (dev) {
          dev.entity = m.proposedEntity;
          applied++;
        }
      }
      if (datalist && !existingOpts[m.proposedEntity]) {
        var opt = document.createElement('option');
        opt.value = m.proposedEntity;
        if (m.friendlyName) opt.label = m.friendlyName;
        datalist.appendChild(opt);
        existingOpts[m.proposedEntity] = true;
      }
    });

    if (applied > 0 && !projectOverride) {
      syncLiveProject(proj);
      showToast('Applied ' + applied + ' Home Assistant entity bindings');
    }
    return applied;
  }

  // ===========================================================================
  // 4. 24-HOUR THERMAL & OCCUPANCY TIMELINE REPLAY
  // ===========================================================================
  function pickRoomByKinds(rooms, kinds) {
    for (var k = 0; k < kinds.length; k++) {
      var found = rooms.find(function (r) { return r.kind === kinds[k]; });
      if (found) return found;
    }
    return rooms[0] || null;
  }

  function buildSimulated24hFrames(proj) {
    var rooms = (proj && proj.rooms) || [];
    var devices = (proj && proj.devices) || [];
    var frames = [];

    var rBed = pickRoomByKinds(rooms, ['bedroom', 'living']);
    var rBath = pickRoomByKinds(rooms, ['bath', 'hallway', 'living']);
    var rKitchen = pickRoomByKinds(rooms, ['kitchen', 'dining', 'living']);
    var rOffice = pickRoomByKinds(rooms, ['office', 'studio', 'living']);
    var rDining = pickRoomByKinds(rooms, ['dining', 'kitchen', 'living']);
    var rLiving = pickRoomByKinds(rooms, ['living', 'studio', 'dining']);
    var rHall = pickRoomByKinds(rooms, ['hallway', 'hall', 'living']);

    var BASE_PROFILE = {
      living:  { night: 18.8, day: 20.6, evening: 22.1, target: 21.5 },
      kitchen: { night: 19.0, day: 20.8, evening: 23.2, target: 21.0 },
      dining:  { night: 18.8, day: 20.5, evening: 21.6, target: 21.0 },
      bedroom: { night: 17.3, day: 18.6, evening: 18.1, target: 18.5 },
      bath:    { night: 19.6, day: 21.2, evening: 23.6, target: 23.0 },
      office:  { night: 18.0, day: 21.4, evening: 19.3, target: 20.8 },
      hallway: { night: 18.2, day: 19.6, evening: 20.2, target: 19.5 },
      hall:    { night: 18.2, day: 19.6, evening: 20.2, target: 19.5 },
      balcony: { night: 10.5, day: 17.8, evening: 13.5, target: 16.0 }
    };

    for (var step = 0; step < 96; step++) {
      var minute = step * 15;
      var hour = minute / 60;
      var entities = {};

      // Determine occupied room across the 24-hour day
      var occRoom = rBed;
      if (hour >= 6.5 && hour < 7.25) occRoom = rBath;
      else if (hour >= 7.25 && hour < 8.25) occRoom = rKitchen;
      else if (hour >= 8.25 && hour < 8.75) occRoom = rHall;
      else if (hour >= 8.75 && hour < 12.25) occRoom = rOffice;
      else if (hour >= 12.25 && hour < 13.25) occRoom = rKitchen;
      else if (hour >= 13.25 && hour < 17.5) occRoom = rOffice;
      else if (hour >= 17.5 && hour < 18.75) occRoom = rKitchen;
      else if (hour >= 18.75 && hour < 19.75) occRoom = rDining;
      else if (hour >= 19.75 && hour < 22.5) occRoom = rLiving;
      else if (hour >= 22.5 && hour < 23.0) occRoom = rBath;
      else occRoom = rBed;

      var c = occRoom ? polyCentroid(occRoom.poly) : [3, 3];
      var wobbleX = Math.sin(step * 0.7) * 0.35;
      var wobbleY = Math.cos(step * 0.5) * 0.25;
      var person = {
        active: true,
        x: Number((c[0] + wobbleX).toFixed(2)),
        y: Number((c[1] + wobbleY).toFixed(2)),
        z: occRoom ? (Number(occRoom.floor_z) || 0) : 0
      };

      var tempSum = 0;
      var tempCount = 0;
      var lightsOn = 0;

      rooms.forEach(function (r, idx) {
        var prof = BASE_PROFILE[r.kind] || { night: 18.5, day: 20.5, evening: 21.4, target: 21.0 };
        var solarWave = Math.max(0, Math.sin(((hour - 8) / 14) * Math.PI));
        var eveningBoost = (hour >= 17.5 && hour <= 22.5) ? Math.sin(((hour - 17.5) / 5) * Math.PI) : 0;
        var morningBath = (r.kind === 'bath' && hour >= 6.0 && hour <= 8.0) ? 2.4 * Math.sin(((hour - 6.0) / 2) * Math.PI) : 0;
        var officeWork = (r.kind === 'office' && hour >= 8.5 && hour <= 17.5) ? 1.1 : 0;
        var temp = prof.night + (prof.day - prof.night) * solarWave + (prof.evening - prof.day) * eveningBoost + morningBath + officeWork + ((idx % 3) - 1) * 0.15;
        temp = Number(temp.toFixed(1));
        var target = (hour >= 23 || hour < 6) ? Number((prof.target - 1.5).toFixed(1)) : prof.target;
        var heating = temp < target - 0.15 && r.kind !== 'balcony';

        // Realistic light schedule
        var isLightOn = false;
        if (occRoom && occRoom.id === r.id && (hour < 8.5 || hour >= 17.25)) isLightOn = true;
        if ((r.kind === 'living' || r.kind === 'dining') && hour >= 18.25 && hour < 22.5) isLightOn = true;
        if (r.kind === 'kitchen' && ((hour >= 7.0 && hour < 8.25) || (hour >= 17.5 && hour < 20.0))) isLightOn = true;
        if (r.kind === 'office' && hour >= 8.75 && hour < 17.5) isLightOn = true;
        if (r.kind === 'hallway' || r.kind === 'hall') {
          if ((hour >= 7.0 && hour < 8.75) || (hour >= 18.0 && hour < 21.5)) isLightOn = true;
        }
        if (hour >= 23.25 || hour < 6.25) isLightOn = false;

        var e = r.entities || {};
        var lId = e.light || ('light.' + r.id);
        entities[lId] = {
          state: isLightOn ? 'on' : 'off',
          brightness: isLightOn ? (hour >= 21 ? 150 : 230) : 0,
          friendly_name: r.name + ' Light'
        };
        if (isLightOn) lightsOn++;

        if (e.climate) {
          entities[e.climate] = {
            state: heating ? 'heat' : 'auto',
            current_temp: temp,
            target_temp: target,
            hvac_action: heating ? 'heating' : 'idle',
            _base_temp: temp,
            friendly_name: r.name + ' Climate'
          };
        }
        if (e.temp) {
          entities[e.temp] = {
            state: temp.toFixed(1),
            value: temp,
            unit: '°C',
            device_class: 'temperature',
            _base_temp: temp,
            friendly_name: r.name + ' Temperature'
          };
        }
        if (r.kind !== 'balcony') {
          tempSum += temp;
          tempCount++;
        }
      });

      devices.forEach(function (d) {
        if (!d.entity) return;
        if (d.kind === 'radar') {
          var res = typeof F2T.evaluateRadar === 'function'
            ? F2T.evaluateRadar(d, person)
            : { detected: false, distance_m: 0 };
          entities[d.entity] = {
            state: res.detected ? 'on' : 'off',
            distance_m: res.distance_m,
            device_class: 'occupancy',
            friendly_name: d.label
          };
        } else if (d.kind === 'speaker') {
          var playing = (hour >= 18.0 && hour < 22.0) || (hour >= 7.25 && hour < 8.25);
          entities[d.entity] = {
            state: playing ? 'playing' : 'idle',
            volume: playing ? 0.35 : 0.2,
            media_title: playing ? 'Evening Chill Radio' : '',
            friendly_name: d.label
          };
        } else if (d.kind === 'sensor') {
          var doorOpen = (Math.abs(hour - 8.5) < 0.2) || (Math.abs(hour - 17.5) < 0.2);
          entities[d.entity] = {
            state: doorOpen ? 'on' : 'off',
            device_class: d.entity.indexOf('door') !== -1 ? 'door' : 'motion',
            friendly_name: d.label
          };
        }
      });

      if (!entities['binary_sensor.front_door']) {
        entities['binary_sensor.front_door'] = {
          state: (Math.abs(hour - 8.5) < 0.2 || Math.abs(hour - 17.5) < 0.2) ? 'on' : 'off',
          device_class: 'door',
          friendly_name: 'Front Door'
        };
      }

      frames.push({
        minute: minute,
        person: person,
        entities: entities,
        occupiedRoom: occRoom ? occRoom.name : '',
        lightsOn: lightsOn,
        avgTempC: tempCount ? Number((tempSum / tempCount).toFixed(1)) : 20.5
      });
    }
    return frames;
  }

  /** Local wall-clock time in ms. HA exports UTC ("...Z" or "+00:00"), the scrubber shows local time. */
  function parseTimestamp(ts) {
    if (ts == null || ts === '') return null;
    var str = String(ts).trim();
    var hhmm = str.match(/^(\d{1,2}):(\d{2})/);
    if (hhmm) return new Date(2000, 0, 1, Number(hhmm[1]), Number(hhmm[2])).getTime();
    var ms = new Date(str.replace(/^(\d{4}-\d{2}-\d{2}) /, '$1T')).getTime();
    return isNaN(ms) ? null : ms;
  }

  /**
   * The point in time that each of the 96 frames stands for.
   * One calendar day is shown as that day. A longer export (HA's default is "the last 24 hours",
   * which crosses midnight) is shown as the 24 hours before its last record.
   */
  function frameTimes(first, last) {
    var day = new Date(last);
    day.setHours(0, 0, 0, 0);
    var singleDay = first >= day.getTime();
    var out = [];
    for (var s = 0; s < 96; s++) {
      var t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, s * 15).getTime();
      if (!singleDay && t > last) t = new Date(day.getFullYear(), day.getMonth(), day.getDate() - 1, 0, s * 15).getTime();
      out.push(t);
    }
    return out;
  }

  /** Split one CSV line, respecting "quoted, fields". */
  function splitCsvLine(line) {
    var out = [], cur = '', quoted = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (ch === '"') {
        if (quoted && line[i + 1] === '"') { cur += '"'; i++; } else quoted = !quoted;
      } else if (ch === ',' && !quoted) {
        out.push(cur.trim());
        cur = '';
      } else cur += ch;
    }
    out.push(cur.trim());
    return out;
  }

  function parseHistoryRecords(raw) {
    var records = [];
    if (typeof raw === 'string') {
      var trimmed = raw.trim();
      if (!trimmed) return records;
      if (trimmed[0] === '[' || trimmed[0] === '{') {
        var json = JSON.parse(trimmed);
        return parseHistoryRecords(json);
      }
      // CSV parsing: entity_id,state,last_changed[,current_temperature,target_temperature,hvac_action]
      var lines = trimmed.split(/\r?\n/).filter(function (l) { return l.trim().length > 0; });
      if (lines.length < 2) return records;
      var headers = splitCsvLine(lines[0]).map(function (h) { return h.toLowerCase(); });
      var idxEnt = headers.indexOf('entity_id');
      var idxState = headers.indexOf('state');
      var idxTs = headers.indexOf('last_changed');
      if (idxTs === -1) idxTs = headers.indexOf('timestamp');
      if (idxTs === -1) idxTs = headers.indexOf('last_updated');
      var idxCurT = headers.indexOf('current_temperature');
      var idxTgtT = headers.indexOf('target_temperature');
      var idxHvac = headers.indexOf('hvac_action');
      if (idxEnt === -1 || idxState === -1 || idxTs === -1) {
        throw new Error('CSV must include entity_id, state, and last_changed (or timestamp) columns.');
      }
      for (var i = 1; i < lines.length; i++) {
        var cols = splitCsvLine(lines[i]);
        if (!cols[idxEnt]) continue;
        var attrs = {};
        if (idxCurT !== -1 && cols[idxCurT]) attrs.current_temperature = Number(cols[idxCurT]);
        if (idxTgtT !== -1 && cols[idxTgtT]) attrs.temperature = Number(cols[idxTgtT]);
        if (idxHvac !== -1 && cols[idxHvac]) attrs.hvac_action = cols[idxHvac];
        records.push({
          entity_id: cols[idxEnt],
          state: cols[idxState],
          last_changed: cols[idxTs],
          attributes: attrs
        });
      }
      return records;
    }

    if (Array.isArray(raw)) {
      raw.forEach(function (entry) {
        if (Array.isArray(entry)) {
          // With minimal_response only the first and last record carry entity_id and attributes
          var head = entry[0] || {};
          entry.forEach(function (sub) {
            if (!sub || !(sub.entity_id || head.entity_id)) return;
            records.push({
              entity_id: sub.entity_id || head.entity_id,
              state: sub.state,
              last_changed: sub.last_changed || sub.last_updated,
              attributes: sub.attributes || head.attributes
            });
          });
        } else if (entry && entry.entity_id) {
          records.push(entry);
        }
      });
    } else if (raw && typeof raw === 'object') {
      if (Array.isArray(raw.history)) return parseHistoryRecords(raw.history);
      if (Array.isArray(raw.records)) return parseHistoryRecords(raw.records);
      if (Array.isArray(raw.events)) return parseHistoryRecords(raw.events);
    }
    return records;
  }

  function loadTimelineData(rawOrData) {
    var proj = getActiveProject();
    var baseFrames = buildSimulated24hFrames(proj);

    if (!rawOrData || rawOrData === 'builtin' || rawOrData === 'demo') {
      proState.timeline.source = 'built-in';
      proState.timeline.frames = baseFrames;
      proState.timeline.entityCount = Object.keys((baseFrames[0] && baseFrames[0].entities) || {}).length;
      showTimelineBar(true);
      var res0 = setTimelineMinute(proState.timeline.minute);
      return { source: 'built-in', frameCount: baseFrames.length, entityCount: proState.timeline.entityCount, snapshot: res0 };
    }

    var records = parseHistoryRecords(rawOrData);
    if (!records.length) {
      throw new Error('No history records found. Provide HA /api/history JSON or CSV with entity_id,state,last_changed.');
    }

    // Group by entity_id and sort chronologically
    var byEntity = {};
    var firstAt = Infinity, lastAt = -Infinity;
    records.forEach(function (rec) {
      var at = parseTimestamp(rec.last_changed || rec.last_updated || rec.timestamp);
      if (at == null) return;
      firstAt = Math.min(firstAt, at);
      lastAt = Math.max(lastAt, at);
      if (!byEntity[rec.entity_id]) byEntity[rec.entity_id] = [];
      byEntity[rec.entity_id].push({
        at: at,
        state: String(rec.state),
        attributes: rec.attributes || {}
      });
    });

    var importedEntities = Object.keys(byEntity);
    if (!importedEntities.length) {
      throw new Error('No record has a readable time. last_changed must look like 2026-01-15T18:30:00+00:00.');
    }
    importedEntities.forEach(function (eid) {
      byEntity[eid].sort(function (a, b) { return a.at - b.at; });
    });
    var times = frameTimes(firstAt, lastAt);

    // Put the records on the 96 x 15-min frames; a value holds until the next record.
    // Nothing simulated may stay in an imported day, so entities without data are simply unknown.
    for (var s = 0; s < baseFrames.length; s++) {
      var f = baseFrames[s];
      f.entities = {};
      f.person = { active: false, x: 0, y: 0, z: 0 };
      f.occupiedRoom = '';
      importedEntities.forEach(function (eid) {
        var series = byEntity[eid];
        var chosen = null;
        for (var j = 0; j < series.length; j++) {
          if (series[j].at <= times[s]) chosen = series[j];
          else break;
        }
        if (!chosen) return;
        var domain = eid.split('.')[0];
        var attrs = chosen.attributes || {};
        if (domain === 'light') {
          var isOn = chosen.state === 'on';
          f.entities[eid] = {
            state: isOn ? 'on' : 'off',
            brightness: attrs.brightness != null ? Number(attrs.brightness) : (isOn ? 220 : 0),
            friendly_name: attrs.friendly_name || eid
          };
        } else if (domain === 'climate') {
          var ct = attrs.current_temperature != null ? Number(attrs.current_temperature) : undefined;
          var tt = attrs.temperature != null ? Number(attrs.temperature) : undefined;
          var act = attrs.hvac_action || (chosen.state === 'heat' && ct != null && tt != null && ct < tt - 0.1 ? 'heating' : 'idle');
          f.entities[eid] = {
            state: chosen.state,
            current_temp: ct,
            target_temp: tt,
            hvac_action: act,
            _base_temp: ct,
            friendly_name: attrs.friendly_name || eid
          };
        } else if (domain === 'sensor') {
          var val = parseFloat(chosen.state);
          if (attrs.unit_of_measurement === '°F' && isFinite(val)) {
            val = Number(((val - 32) / 1.8).toFixed(1));
            attrs = { unit_of_measurement: '°C', device_class: attrs.device_class, friendly_name: attrs.friendly_name };
          }
          f.entities[eid] = {
            state: chosen.state,
            value: isFinite(val) ? val : undefined,
            unit: attrs.unit_of_measurement || '°C',
            device_class: attrs.device_class || 'temperature',
            _base_temp: isFinite(val) ? val : undefined,
            friendly_name: attrs.friendly_name || eid
          };
        } else if (domain === 'binary_sensor') {
          f.entities[eid] = {
            state: chosen.state === 'on' ? 'on' : 'off',
            distance_m: attrs.distance_m != null ? Number(attrs.distance_m) : undefined,
            device_class: attrs.device_class || 'occupancy',
            friendly_name: attrs.friendly_name || eid
          };
        } else if (domain === 'media_player') {
          f.entities[eid] = {
            state: chosen.state,
            volume: attrs.volume_level != null ? Number(attrs.volume_level) : 0.35,
            media_title: attrs.media_title || '',
            friendly_name: attrs.friendly_name || eid
          };
        }
      });

      // Recompute frame summary metrics after overlay
      var lo = 0, tSum = 0, tCnt = 0;
      ((proj && proj.rooms) || []).forEach(function (r) {
        var re = r.entities || {};
        var lid = re.light || ('light.' + r.id);
        if (f.entities[lid] && f.entities[lid].state === 'on') lo++;
        var ce = re.climate && f.entities[re.climate];
        var te = re.temp && f.entities[re.temp];
        var tVal = ce && ce.current_temp != null ? Number(ce.current_temp) : (te && te.value != null ? Number(te.value) : null);
        if (tVal != null && isFinite(tVal) && r.kind !== 'balcony') {
          tSum += tVal;
          tCnt++;
        }
      });
      f.lightsOn = lo;
      f.avgTempC = tCnt ? Number((tSum / tCnt).toFixed(1)) : null;
      f.occupiedRoom = ((proj && proj.devices) || []).filter(function (d) {
        return d.kind === 'radar' && f.entities[d.entity] && f.entities[d.entity].state === 'on';
      }).map(function (d) {
        var rm = (proj.rooms || []).find(function (r) { return r.id === d.room; });
        return rm ? rm.name : (d.label || '');
      }).filter(function (n, i, all) { return n && all.indexOf(n) === i; }).join(', ');
    }

    proState.timeline.source = 'imported (' + importedEntities.length + ' entities)';
    proState.timeline.frames = baseFrames;
    proState.timeline.entityCount = importedEntities.length;
    showTimelineBar(true);
    var snap = setTimelineMinute(proState.timeline.minute);
    return {
      source: proState.timeline.source,
      frameCount: baseFrames.length,
      entityCount: importedEntities.length,
      snapshot: snap
    };
  }

  function setTimelineMinute(minute) {
    var proj = getActiveProject();
    if (!proState.timeline.frames) {
      proState.timeline.frames = buildSimulated24hFrames(proj);
    }
    var m = Math.max(0, Math.min(1425, Math.round((Number(minute) || 0) / 15) * 15));
    proState.timeline.minute = m;
    var idx = Math.max(0, Math.min(95, Math.floor(m / 15)));
    var frame = proState.timeline.frames[idx];
    if (!frame) return null;

    var nextState = {
      mode: 'demo',
      connected: true,
      ambientOffsetC: 0,
      person: {
        active: frame.person.active,
        x: frame.person.x,
        y: frame.person.y,
        z: frame.person.z
      },
      entities: JSON.parse(JSON.stringify(frame.entities))
    };

    // A live connection keeps its own state; the replay is only shown on top of it
    proState.timeline.overLive = !!(studio.ha && studio.ha.state && studio.ha.state.mode === 'ha');
    if (studio.ha && !proState.timeline.overLive) {
      studio.ha.state = nextState;
    }
    if (typeof studio.haOnStateChange === 'function') {
      studio.haOnStateChange(nextState);
    } else {
      if (studio.renderer && typeof studio.renderer.setState === 'function') studio.renderer.setState(nextState);
      if (studio.editor && typeof studio.editor.setState === 'function') studio.editor.setState(nextState);
    }

    var clock = formatClock(m);
    var slider = document.getElementById('proTlSlider');
    var clockEl = document.getElementById('proTlClock');
    var metaEl = document.getElementById('proTlMeta');
    if (slider && Number(slider.value) !== m) slider.value = String(m);
    if (clockEl) clockEl.textContent = clock;
    if (metaEl) {
      metaEl.textContent = frame.lightsOn + ' lights · ' + (frame.avgTempC == null ? '–' : frame.avgTempC.toFixed(1)) + '°C avg' + (frame.occupiedRoom ? ' · ' + frame.occupiedRoom : '');
    }

    return {
      minute: m,
      clock: clock,
      lightsOn: frame.lightsOn,
      avgTempC: frame.avgTempC,
      occupiedRoom: frame.occupiedRoom
    };
  }

  function playTimeline() {
    if (proState.timeline.playing) return;
    if (!proState.timeline.frames) {
      proState.timeline.frames = buildSimulated24hFrames(getActiveProject());
    }
    showTimelineBar(true);
    proState.timeline.playing = true;
    syncTimelinePlayBtn();
    scheduleTimelineTick();
  }

  function pauseTimeline() {
    proState.timeline.playing = false;
    clearInterval(proState.timeline.timer);
    proState.timeline.timer = null;
    syncTimelinePlayBtn();
  }

  function scheduleTimelineTick() {
    clearInterval(proState.timeline.timer);
    if (!proState.timeline.playing) return;
    var sp = SPEEDS[proState.timeline.speedIdx] || SPEEDS[1];
    proState.timeline.timer = setInterval(function () {
      var nextMin = proState.timeline.minute + 15;
      if (nextMin > 1425) nextMin = 0;
      setTimelineMinute(nextMin);
    }, sp.ms);
  }

  function syncTimelinePlayBtn() {
    var btn = document.getElementById('proTlPlayBtn');
    if (!btn) return;
    btn.textContent = proState.timeline.playing ? '❚❚ Pause' : '▶ Play';
    btn.classList.toggle('active', proState.timeline.playing);
  }

  function showTimelineBar(visible) {
    proState.timeline.visible = !!visible;
    var bar = document.getElementById('proTimelineBar');
    if (bar) bar.classList.toggle('open', proState.timeline.visible);
    if (visible && !proState.timeline.frames) {
      proState.timeline.frames = buildSimulated24hFrames(getActiveProject());
      setTimelineMinute(proState.timeline.minute);
    }
    if (!visible) {
      pauseTimeline();
      if (proState.timeline.overLive) {
        proState.timeline.overLive = false;
        if (studio.haOnStateChange && studio.ha) studio.haOnStateChange(studio.ha.state);
      }
    }
  }

  // ===========================================================================
  // 5. EXPANDED 3D PROP PACK
  // ===========================================================================
  function addProProp(propKeyOrLabel, roomId) {
    var proj = getActiveProject();
    if (!proj) return null;
    var needle = foldString(propKeyOrLabel);
    var spec = PROP_CATALOG.find(function (p) {
      return p.key === propKeyOrLabel || foldString(p.key) === needle || foldString(p.label) === needle;
    });
    if (!spec) return null;

    var rooms = proj.rooms || [];
    var targetRoom = null;
    if (roomId) {
      targetRoom = rooms.find(function (r) { return r.id === roomId; });
    }
    if (!targetRoom && studio.editor && studio.editor.selected && studio.editor.selected.type === 'room') {
      targetRoom = rooms.find(function (r) { return r.id === studio.editor.selected.id; });
    }
    if (!targetRoom && rooms.length) {
      targetRoom = rooms[0];
    }

    var center = targetRoom ? polyCentroid(targetRoom.poly) : [3, 3];
    var zFloor = targetRoom ? (Number(targetRoom.floor_z) || 0) : 0;

    proj.props = Array.isArray(proj.props) ? proj.props : [];
    // Offset slightly if another prop already sits near the center
    var sameSpotCount = proj.props.filter(function (existing) {
      var ex = (Number(existing.x) || 0) + (Number(existing.w) || 0) * 0.5;
      var ey = (Number(existing.y) || 0) + (Number(existing.d) || 0) * 0.5;
      return Math.hypot(ex - center[0], ey - center[1]) < 0.7;
    }).length;
    var offsetX = (sameSpotCount % 3) * 0.45 - (sameSpotCount > 0 ? 0.3 : 0);
    var offsetY = Math.floor(sameSpotCount / 3) * 0.45;

    if (studio.editor && typeof studio.editor.pushUndo === 'function') {
      studio.editor.pushUndo();
    }

    var prop = {
      id: 'pro_' + spec.key + '_' + Math.random().toString(36).slice(2, 6),
      kind: 'furniture',
      proType: spec.key,
      label: spec.label,
      x: Number((center[0] - spec.w * 0.5 + offsetX).toFixed(2)),
      y: Number((center[1] - spec.d * 0.5 + offsetY).toFixed(2)),
      z: zFloor,
      w: spec.w,
      d: spec.d,
      h: spec.h,
      color: spec.color
    };

    proj.props.push(prop);
    syncLiveProject(proj);

    var sel = { type: 'prop', id: prop.id };
    if (studio.editor && typeof studio.editor.setSelected === 'function') {
      studio.editor.setSelected(sel);
    }
    if (typeof studio.editorOnSelect === 'function') {
      studio.editorOnSelect(sel);
    }

    showToast('Added ' + spec.label + (targetRoom ? ' to ' + targetRoom.name : ''));
    return prop;
  }

  // ===========================================================================
  // 6. KIOSK EXPORT OPTIONS
  // ===========================================================================
  function getKioskOptions() {
    var kEl = document.getElementById('proExportKiosk');
    var lEl = document.getElementById('proExportLockCam');
    var nEl = document.getElementById('proExportNightDim');
    if (kEl) proState.kioskOptions.kiosk = !!kEl.checked;
    if (lEl) proState.kioskOptions.lockCamera = !!lEl.checked;
    if (nEl) proState.kioskOptions.nightDim = !!nEl.checked;
    return {
      kiosk: !!proState.kioskOptions.kiosk,
      lockCamera: !!proState.kioskOptions.lockCamera,
      nightDim: !!proState.kioskOptions.nightDim,
      nightStart: proState.kioskOptions.nightStart,
      nightEnd: proState.kioskOptions.nightEnd
    };
  }

  function setKioskOptions(opts) {
    if (!opts || typeof opts !== 'object') return getKioskOptions();
    if (opts.kiosk !== undefined) proState.kioskOptions.kiosk = !!opts.kiosk;
    if (opts.lockCamera !== undefined) proState.kioskOptions.lockCamera = !!opts.lockCamera;
    if (opts.nightDim !== undefined) proState.kioskOptions.nightDim = !!opts.nightDim;
    if (opts.nightStart != null && isFinite(Number(opts.nightStart))) proState.kioskOptions.nightStart = Number(opts.nightStart);
    if (opts.nightEnd != null && isFinite(Number(opts.nightEnd))) proState.kioskOptions.nightEnd = Number(opts.nightEnd);

    var kEl = document.getElementById('proExportKiosk');
    var lEl = document.getElementById('proExportLockCam');
    var nEl = document.getElementById('proExportNightDim');
    if (kEl) kEl.checked = proState.kioskOptions.kiosk;
    if (lEl) lEl.checked = proState.kioskOptions.lockCamera;
    if (nEl) nEl.checked = proState.kioskOptions.nightDim;
    triggerExportModalRefresh();
    return getKioskOptions();
  }

  function triggerExportModalRefresh() {
    var themeSel = document.getElementById('exportDefaultTheme');
    if (themeSel) {
      themeSel.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  // ===========================================================================
  // 7. DOM INJECTION & UI WIRING
  // ===========================================================================
  function injectStyles() {
    if (document.getElementById('f2t-pro-styles')) return;
    var style = document.createElement('style');
    style.id = 'f2t-pro-styles';
    style.textContent = [
      '.f2t-pro-badge{font-family:var(--font-mono);font-size:10px;font-weight:800;letter-spacing:.06em;padding:2px 6px;border-radius:5px;background:linear-gradient(135deg,#f59e0b,#38bdf8);color:#041320;box-shadow:0 0 12px rgba(245,158,11,.35);}',
      '.f2t-pro-btn{border-color:rgba(245,158,11,.45)!important;background:linear-gradient(135deg,rgba(245,158,11,.15),rgba(56,189,248,.12))!important;color:var(--text-primary)!important;font-weight:600;}',
      '.f2t-pro-btn:hover{border-color:var(--amber)!important;box-shadow:0 0 14px rgba(245,158,11,.24);}',
      '#proModal .modal{max-width:780px;}',
      '.pro-map-table-wrap{max-height:245px;overflow-y:auto;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);}',
      '.pro-map-table{width:100%;border-collapse:collapse;font-size:12px;}',
      '.pro-map-table th,.pro-map-table td{padding:7px 9px;border-bottom:1px solid var(--border-subtle);text-align:left;vertical-align:middle;}',
      '.pro-map-table th{position:sticky;top:0;background:var(--bg-panel-elev);font-size:10.5px;text-transform:uppercase;letter-spacing:.05em;color:var(--text-muted);z-index:2;}',
      '.pro-map-table tr:last-child td{border-bottom:none;}',
      '.pro-map-table code{font-family:var(--font-mono);font-size:11px;color:var(--accent);word-break:break-all;}',
      '.pro-slot-tag{display:inline-block;padding:1px 6px;border-radius:999px;font-family:var(--font-mono);font-size:10px;font-weight:700;background:var(--accent-soft);color:var(--accent);text-transform:uppercase;}',
      '.pro-conf{font-family:var(--font-mono);font-size:11px;font-weight:700;color:var(--emerald);}',
      '.pro-prop-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;}',
      '.pro-prop-card{display:flex;flex-direction:column;gap:4px;padding:10px 11px;border-radius:var(--radius-md);border:1px solid var(--border-subtle);background:var(--bg-panel-elev);text-align:left;cursor:pointer;}',
      '.pro-prop-card:hover{border-color:var(--accent);background:var(--bg-surface);transform:translateY(-1px);}',
      '.pro-prop-head{display:flex;align-items:center;justify-content:space-between;gap:6px;font-weight:600;font-size:12.5px;color:var(--text-primary);}',
      '.pro-prop-swatch{width:10px;height:10px;border-radius:3px;flex-shrink:0;}',
      '.pro-prop-desc{font-size:11px;color:var(--text-secondary);}',
      '.pro-prop-dim{font-family:var(--font-mono);font-size:10px;color:var(--text-muted);}',
      '.pro-kiosk-card{border:1px solid rgba(245,158,11,.35);border-radius:var(--radius-md);padding:11px 12px;background:linear-gradient(135deg,rgba(245,158,11,.08),rgba(56,189,248,.06));display:flex;flex-direction:column;gap:8px;}',
      '.pro-kiosk-title{display:flex;align-items:center;justify-content:space-between;font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--amber);}',
      '.pro-timeline-bar{position:absolute;bottom:106px;left:50%;transform:translateX(-50%);width:min(680px,calc(100% - 24px));padding:8px 12px;border-radius:var(--radius-lg);display:none;align-items:center;gap:10px;z-index:15;}',
      '.pro-timeline-bar.open{display:flex;}',
      '.pro-tl-clock{font-family:var(--font-mono);font-size:14px;font-weight:800;color:var(--amber);min-width:48px;text-align:center;}',
      '.pro-tl-slider{flex:1;min-width:110px;accent-color:var(--amber);cursor:pointer;}',
      '.pro-tl-meta{font-family:var(--font-mono);font-size:10.5px;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:210px;}',
      '@media (max-width:680px){.pro-prop-grid{grid-template-columns:repeat(2,1fr);}.pro-tl-meta{display:none;}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function renderMapperTable(mappings, parsedCount, areasLoaded) {
    var statusEl = document.getElementById('proMapperStatus');
    var tbody = document.getElementById('proMapperTbody');
    var applyBtn = document.getElementById('proApplyBindingsBtn');
    if (!tbody || !statusEl) return;

    if (!mappings || !mappings.length) {
      var msg = areasLoaded > 0 && parsedCount === 0
        ? ('Loaded ' + areasLoaded + ' HA areas into memory. Now paste or drop core.entity_registry (or /api/states).')
        : (parsedCount > 0 ? ('Parsed ' + parsedCount + ' entities — no matching rooms/devices found.') : 'Paste HA /api/states or core.entity_registry JSON, or click "Use Sample HA States".');
      statusEl.textContent = msg;
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:16px;">No proposed bindings yet.</td></tr>';
      if (applyBtn) applyBtn.disabled = true;
      return;
    }

    statusEl.textContent = 'Matched ' + mappings.length + ' bindings from ' + parsedCount + ' HA entities' + (areasLoaded ? (' + ' + areasLoaded + ' areas') : '') + '.';
    tbody.innerHTML = mappings.map(function (m, idx) {
      return '<tr>' +
        '<td><input type="checkbox" class="pro-map-chk" data-midx="' + idx + '"' + (m.checked ? ' checked' : '') + '></td>' +
        '<td><strong>' + escapeHtml(m.targetLabel) + '</strong> <span class="pro-slot-tag">' + escapeHtml(m.slot) + '</span></td>' +
        '<td><code style="color:var(--text-muted);">' + escapeHtml(m.currentEntity || '—') + '</code></td>' +
        '<td><code>' + escapeHtml(m.proposedEntity) + '</code><div style="font-size:10.5px;color:var(--text-muted);">' + escapeHtml(m.friendlyName || '') + '</div></td>' +
        '<td><span class="pro-conf">' + m.confidence + '%</span></td>' +
      '</tr>';
    }).join('');
    if (applyBtn) applyBtn.disabled = false;
  }

  function openModal(tabName) {
    var modal = document.getElementById('proModal');
    if (!modal) return;
    modal.classList.add('open');
    if (tabName) selectProTab(tabName);
  }

  function closeModal() {
    var modal = document.getElementById('proModal');
    if (modal) modal.classList.remove('open');
  }

  function selectProTab(tabName) {
    document.querySelectorAll('#proModal .modal-tab[data-ptab]').forEach(function (t) {
      t.classList.toggle('active', t.dataset.ptab === tabName);
    });
    ['mapper', 'timeline', 'props'].forEach(function (name) {
      var pane = document.getElementById('ptab_' + name);
      if (pane) pane.classList.toggle('active', name === tabName);
    });
  }

  function mountTopbarControls() {
    if (document.getElementById('proToolsBtn')) return;
    var brand = document.querySelector('.brand-badge');
    if (brand) {
      var proBadge = document.createElement('span');
      proBadge.className = 'f2t-pro-badge';
      proBadge.id = 'proBrandBadge';
      proBadge.textContent = 'PRO';
      brand.appendChild(proBadge);
    }

    var exportBtn = document.getElementById('openExportBtn');
    if (exportBtn && exportBtn.parentElement) {
      var btn = document.createElement('button');
      btn.id = 'proToolsBtn';
      btn.type = 'button';
      btn.className = 'btn f2t-pro-btn';
      btn.title = 'Open Floorplan2Twin Pro Tools (Auto-Mapper, 24h Timeline, 3D Props)';
      btn.innerHTML = '<span aria-hidden="true">✦</span> Pro Tools';
      btn.addEventListener('click', function () { openModal('mapper'); });
      exportBtn.parentElement.insertBefore(btn, exportBtn);
    }

    if (document.title && document.title.indexOf('Pro') === -1) {
      document.title = document.title.replace('Floorplan2Twin V1', 'Floorplan2Twin Pro V1');
    }
  }

  function mountProModal() {
    if (document.getElementById('proModal')) return;
    var propCardsHtml = PROP_CATALOG.map(function (p) {
      return '<button type="button" class="pro-prop-card" data-pro-prop="' + escapeHtml(p.key) + '">' +
        '<div class="pro-prop-head"><span>' + p.icon + ' ' + escapeHtml(p.label) + '</span><span class="pro-prop-swatch" style="background:' + escapeHtml(p.color) + '"></span></div>' +
        '<div class="pro-prop-desc">' + escapeHtml(p.desc) + '</div>' +
        '<div class="pro-prop-dim">' + p.w.toFixed(2) + ' × ' + p.d.toFixed(2) + ' × ' + p.h.toFixed(2) + ' m</div>' +
      '</button>';
    }).join('');

    var wrap = document.createElement('div');
    wrap.id = 'proModal';
    wrap.className = 'modal-backdrop';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'proModalTitle');
    wrap.innerHTML =
      '<div class="modal">' +
        '<div class="modal-header">' +
          '<div id="proModalTitle" class="modal-title"><span class="f2t-pro-badge">PRO</span><span>Floorplan2Twin Pro Suite</span></div>' +
          '<button id="closeProModalBtn" type="button" class="btn btn-sm">Close</button>' +
        '</div>' +
        '<div class="modal-tabs" role="tablist">' +
          '<button type="button" class="modal-tab active" data-ptab="mapper">HA Auto-Mapper</button>' +
          '<button type="button" class="modal-tab" data-ptab="timeline">24h Thermal &amp; Occupancy Replay</button>' +
          '<button type="button" class="modal-tab" data-ptab="props">3D Prop Pack &amp; Kiosk</button>' +
        '</div>' +
        '<div class="modal-body">' +
          /* TAB 1: HA Auto-Mapper */
          '<div id="ptab_mapper" class="modal-pane active">' +
            '<div id="proHaDropzone" class="dropzone" tabindex="0">' +
              '<div style="font-weight:600;margin-bottom:3px;">Drop HA <code>/api/states</code> or <code>.storage/core.entity_registry</code> / <code>core.area_registry</code> JSON</div>' +
              '<div style="font-size:11.5px;color:var(--text-secondary);">Auto-matches English &amp; German rooms (Wohnzimmer, Küche, Schlafzimmer, Bad, Flur, Büro) to lights, climates, temp sensors, radars &amp; speakers.</div>' +
            '</div>' +
            '<input id="proHaFileInput" type="file" accept=".json,application/json" hidden>' +
            '<div class="field">' +
              '<label><span>Paste HA JSON</span><span class="btn-row" style="gap:6px;"><button id="proUseSampleHaBtn" type="button" class="btn btn-sm">Use Sample HA States</button><button id="proParseHaBtn" type="button" class="btn btn-sm btn-primary">Analyze JSON</button></span></label>' +
              '<textarea id="proHaJsonInput" class="textarea" rows="4" placeholder="Paste [{&quot;entity_id&quot;:&quot;light.wohnzimmer&quot;,...}] or core.entity_registry JSON here..."></textarea>' +
            '</div>' +
            '<div id="proMapperStatus" style="font-size:12px;color:var(--text-secondary);">Paste HA /api/states or core.entity_registry JSON, or click "Use Sample HA States".</div>' +
            '<div class="pro-map-table-wrap">' +
              '<table class="pro-map-table">' +
                '<thead><tr><th style="width:28px;"><input id="proMapCheckAll" type="checkbox" checked title="Toggle all"></th><th>Target</th><th>Current</th><th>Proposed HA Entity</th><th>Match</th></tr></thead>' +
                '<tbody id="proMapperTbody"><tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:16px;">No proposed bindings yet.</td></tr></tbody>' +
              '</table>' +
            '</div>' +
            '<div class="btn-row" style="justify-content:flex-end;">' +
              '<button id="proApplyBindingsBtn" type="button" class="btn btn-primary" disabled>Apply Bindings</button>' +
            '</div>' +
          '</div>' +

          /* TAB 2: 24h Timeline */
          '<div id="ptab_timeline" class="modal-pane">' +
            '<div class="note-box">' +
              '<strong>24-Hour Thermal &amp; Occupancy Replay:</strong> Scrub through a full 00:00–23:45 day in 15-minute steps. Watch room temperatures, active radiator heating triangles, lights, speakers, and occupancy move live across the 3D twin.' +
            '</div>' +
            '<div class="btn-row">' +
              '<button id="proLoadSimTimelineBtn" type="button" class="btn btn-primary">Load Built-In 24h Simulation</button>' +
              '<button id="proSwitchThermalBtn" type="button" class="btn">Switch to Thermal X-Ray</button>' +
              '<button id="proToggleBarBtn" type="button" class="btn">Toggle Floating Scrubber</button>' +
            '</div>' +
            '<div id="proHistDropzone" class="dropzone" tabindex="0">' +
              '<div style="font-weight:600;margin-bottom:3px;">Import HA Recorder History (JSON or CSV)</div>' +
              '<div style="font-size:11.5px;color:var(--text-secondary);">Drag &amp; drop a Home Assistant <code>/api/history/period</code> JSON export or CSV (<code>entity_id,state,last_changed</code>).</div>' +
            '</div>' +
            '<input id="proHistFileInput" type="file" accept=".json,.csv,text/csv,application/json" hidden>' +
            '<div class="field">' +
              '<label><span>Or Paste History JSON / CSV</span><button id="proLoadHistTextBtn" type="button" class="btn btn-sm">Load Pasted History</button></label>' +
              '<textarea id="proHistTextInput" class="textarea" rows="4" placeholder="entity_id,state,last_changed&#10;sensor.living_temp,21.4,2026-01-15T18:30:00Z&#10;light.living,on,2026-01-15T18:30:00Z"></textarea>' +
            '</div>' +
            '<div id="proTimelineStatus" style="font-size:12px;color:var(--text-secondary);">Ready — built-in 24-hour multi-room thermal &amp; occupancy curve available immediately.</div>' +
          '</div>' +

          /* TAB 3: Expanded 3D Prop Pack & Kiosk */
          '<div id="ptab_props" class="modal-pane">' +
            '<div style="font-size:12px;color:var(--text-secondary);">Click any Pro 3D prop below to drop it directly into the center of your currently selected room (or the first room if none is selected).</div>' +
            '<div class="pro-prop-grid">' + propCardsHtml + '</div>' +
            '<div class="pro-kiosk-card">' +
              '<div class="pro-kiosk-title"><span>Wall-Tablet Kiosk Export</span><span class="badge badge-warn">PRO EXPORT</span></div>' +
              '<div style="font-size:12px;color:var(--text-secondary);">Configure Kiosk Mode (hides demo clutter + adds fullscreen), Touch-Locked 3D Camera, and Auto-Dim Night Mode (22:00–07:00) right inside the Export Modal.</div>' +
              '<div class="btn-row"><button id="proOpenKioskExportBtn" type="button" class="btn btn-primary btn-sm">Open Export Modal with Kiosk Options</button></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.body.appendChild(wrap);

    // Wire modal close & tabs
    document.getElementById('closeProModalBtn').addEventListener('click', closeModal);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) closeModal(); });
    wrap.querySelectorAll('.modal-tab[data-ptab]').forEach(function (tab) {
      tab.addEventListener('click', function () { selectProTab(tab.dataset.ptab); });
    });

    // Tab 1: HA Auto-Mapper wiring
    var haJsonInput = document.getElementById('proHaJsonInput');
    var haFileInput = document.getElementById('proHaFileInput');
    var haDrop = document.getElementById('proHaDropzone');

    function handleHaJsonText(text) {
      try {
        haJsonInput.value = text;
        autoMapEntities(text);
      } catch (err) {
        document.getElementById('proMapperStatus').textContent = 'Parse error: ' + err.message;
        showToast('Invalid HA JSON: ' + err.message);
      }
    }

    document.getElementById('proUseSampleHaBtn').addEventListener('click', function () {
      var sampleText = JSON.stringify(SAMPLE_HA_STATES, null, 2);
      handleHaJsonText(sampleText);
      showToast('Loaded sample EN/DE Home Assistant states');
    });

    document.getElementById('proParseHaBtn').addEventListener('click', function () {
      if (!haJsonInput.value.trim()) {
        showToast('Paste HA JSON or click "Use Sample HA States"');
        return;
      }
      handleHaJsonText(haJsonInput.value);
    });

    function readHaFile(file) {
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function (ev) { handleHaJsonText(ev.target.result); };
      reader.readAsText(file);
    }
    haDrop.addEventListener('click', function () { haFileInput.click(); });
    haDrop.addEventListener('dragover', function (e) { e.preventDefault(); haDrop.classList.add('dragover'); });
    haDrop.addEventListener('dragleave', function () { haDrop.classList.remove('dragover'); });
    haDrop.addEventListener('drop', function (e) {
      e.preventDefault();
      haDrop.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) readHaFile(e.dataTransfer.files[0]);
    });
    haFileInput.addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) readHaFile(e.target.files[0]);
      e.target.value = '';
    });

    document.getElementById('proMapperTbody').addEventListener('change', function (e) {
      if (e.target.classList.contains('pro-map-chk')) {
        var idx = Number(e.target.dataset.midx);
        if (proState.lastMappings[idx]) proState.lastMappings[idx].checked = !!e.target.checked;
      }
    });

    document.getElementById('proMapCheckAll').addEventListener('change', function (e) {
      var checked = !!e.target.checked;
      proState.lastMappings.forEach(function (m) { m.checked = checked; });
      document.querySelectorAll('#proMapperTbody .pro-map-chk').forEach(function (chk) { chk.checked = checked; });
    });

    document.getElementById('proApplyBindingsBtn').addEventListener('click', function () {
      var count = applyMappings(proState.lastMappings);
      if (count > 0) closeModal();
    });

    // Tab 2: Timeline wiring
    var histDrop = document.getElementById('proHistDropzone');
    var histFile = document.getElementById('proHistFileInput');
    var histText = document.getElementById('proHistTextInput');
    var tlStatus = document.getElementById('proTimelineStatus');

    document.getElementById('proLoadSimTimelineBtn').addEventListener('click', function () {
      var res = loadTimelineData('builtin');
      tlStatus.textContent = 'Loaded built-in 24-hour thermal & occupancy curve (' + res.frameCount + ' steps). Floating scrubber active.';
      showToast('24h Thermal & Occupancy Replay active');
      closeModal();
    });

    document.getElementById('proSwitchThermalBtn').addEventListener('click', function () {
      var thBtn = document.querySelector('[data-xray="thermal"]');
      if (thBtn) thBtn.click();
      showToast('Switched to Thermal X-Ray');
    });

    document.getElementById('proToggleBarBtn').addEventListener('click', function () {
      showTimelineBar(!proState.timeline.visible);
    });

    function handleHistoryInput(text) {
      try {
        if (!String(text).trim()) throw new Error('the file is empty.');
        var res = loadTimelineData(text);
        tlStatus.textContent = 'Imported ' + res.entityCount + ' entities across 24 hours. Floating scrubber active.';
        showToast('Imported HA history (' + res.entityCount + ' entities)');
        closeModal();
      } catch (err) {
        tlStatus.textContent = 'History import error: ' + err.message;
        showToast('History import failed: ' + err.message);
      }
    }

    document.getElementById('proLoadHistTextBtn').addEventListener('click', function () {
      if (!histText.value.trim()) {
        showToast('Paste HA Recorder JSON or CSV first');
        return;
      }
      handleHistoryInput(histText.value);
    });

    function readHistFile(file) {
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        histText.value = ev.target.result;
        handleHistoryInput(ev.target.result);
      };
      reader.readAsText(file);
    }
    histDrop.addEventListener('click', function () { histFile.click(); });
    histDrop.addEventListener('dragover', function (e) { e.preventDefault(); histDrop.classList.add('dragover'); });
    histDrop.addEventListener('dragleave', function () { histDrop.classList.remove('dragover'); });
    histDrop.addEventListener('drop', function (e) {
      e.preventDefault();
      histDrop.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) readHistFile(e.dataTransfer.files[0]);
    });
    histFile.addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) readHistFile(e.target.files[0]);
      e.target.value = '';
    });

    // Tab 3: Prop palette & Kiosk shortcut
    wrap.querySelectorAll('[data-pro-prop]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        addProProp(btn.dataset.proProp);
      });
    });

    document.getElementById('proOpenKioskExportBtn').addEventListener('click', function () {
      closeModal();
      var openExp = document.getElementById('openExportBtn');
      if (openExp) openExp.click();
    });
  }

  function mountTimelineBar() {
    if (document.getElementById('proTimelineBar')) return;
    var pane3d = document.querySelector('.pane-3d');
    if (!pane3d) return;

    var bar = document.createElement('div');
    bar.id = 'proTimelineBar';
    bar.className = 'pro-timeline-bar glass-bar';
    bar.setAttribute('aria-label', '24-Hour Thermal and Occupancy Timeline Scrubber');
    bar.innerHTML =
      '<button id="proTlPlayBtn" type="button" class="dock-pill">▶ Play</button>' +
      '<button id="proTlSpeedBtn" type="button" class="dock-pill">4x</button>' +
      '<span id="proTlClock" class="pro-tl-clock">18:30</span>' +
      '<input id="proTlSlider" class="pro-tl-slider" type="range" min="0" max="1425" step="15" value="1110" aria-label="Time of day">' +
      '<span id="proTlMeta" class="pro-tl-meta">24h Replay</span>' +
      '<button id="proTlCloseBtn" type="button" class="dock-pill" title="Collapse Timeline Bar">×</button>';

    pane3d.appendChild(bar);

    document.getElementById('proTlPlayBtn').addEventListener('click', function () {
      if (proState.timeline.playing) pauseTimeline();
      else playTimeline();
    });

    document.getElementById('proTlSpeedBtn').addEventListener('click', function (e) {
      proState.timeline.speedIdx = (proState.timeline.speedIdx + 1) % SPEEDS.length;
      e.target.textContent = SPEEDS[proState.timeline.speedIdx].label;
      if (proState.timeline.playing) scheduleTimelineTick();
    });

    document.getElementById('proTlSlider').addEventListener('input', function (e) {
      setTimelineMinute(Number(e.target.value));
    });

    document.getElementById('proTlCloseBtn').addEventListener('click', function () {
      showTimelineBar(false);
    });
  }

  function mountKioskExportControls() {
    if (document.getElementById('proKioskExportCard')) return;
    var etabHtml = document.getElementById('etabHtml');
    if (!etabHtml) return;

    var card = document.createElement('div');
    card.id = 'proKioskExportCard';
    card.className = 'pro-kiosk-card';
    card.innerHTML =
      '<div class="pro-kiosk-title"><span>Wall-Tablet Kiosk Export</span><span class="f2t-pro-badge">PRO</span></div>' +
      '<label class="checkbox-row"><input id="proExportKiosk" type="checkbox"><span><strong style="color:var(--text-primary);display:block;">Kiosk Wall-Tablet Mode</strong>Hides demo Door/Music/Snapshot clutter and adds a subtle fullscreen toggle.</span></label>' +
      '<label class="checkbox-row"><input id="proExportLockCam" type="checkbox"><span><strong style="color:var(--text-primary);display:block;">Touch-Lock 3D Camera</strong>Locks orbit &amp; pan so hallway tablet taps toggle lights cleanly without spinning the house.</span></label>' +
      '<label class="checkbox-row"><input id="proExportNightDim" type="checkbox"><span><strong style="color:var(--text-primary);display:block;">Auto-Dim Night Mode (22:00–07:00)</strong>Applies a low-glare dimmed overlay &amp; dark theme at night with instant 30s tap-to-wake.</span></label>';

    var noteBox = etabHtml.querySelector('.note-box');
    if (noteBox) {
      etabHtml.insertBefore(card, noteBox);
    } else {
      etabHtml.appendChild(card);
    }

    ['proExportKiosk', 'proExportLockCam', 'proExportNightDim'].forEach(function (id) {
      var chk = document.getElementById(id);
      if (chk) {
        chk.addEventListener('change', function () {
          getKioskOptions();
          triggerExportModalRefresh();
        });
      }
    });
  }

  function bindGlobalEscAndPresetSync() {
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var modal = document.getElementById('proModal');
        if (modal && modal.classList.contains('open')) closeModal();
      }
    });
    var presetSel = document.getElementById('presetSelect');
    if (presetSel) {
      presetSel.addEventListener('change', function () {
        // Rebuild timeline frames for newly loaded preset when next scrubbed
        proState.timeline.frames = null;
        if (proState.timeline.visible) {
          proState.timeline.frames = buildSimulated24hFrames(getActiveProject());
          setTimelineMinute(proState.timeline.minute);
        }
      });
    }
  }

  function initProUI() {
    installStudioHooks();
    injectStyles();
    mountTopbarControls();
    mountProModal();
    mountTimelineBar();
    mountKioskExportControls();
    bindGlobalEscAndPresetSync();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initProUI);
  } else {
    initProUI();
  }

  // ===========================================================================
  // 8. PUBLIC DETERMINISTIC API (window.F2T.Pro)
  // ===========================================================================
  F2T.Pro = {
    version: '1.0.0',
    PROP_CATALOG: PROP_CATALOG,
    SAMPLE_HA_STATES: SAMPLE_HA_STATES,
    openModal: openModal,
    closeModal: closeModal,
    autoMapEntities: autoMapEntities,
    applyMappings: applyMappings,
    loadTimelineData: loadTimelineData,
    setTimelineMinute: setTimelineMinute,
    showTimelineBar: showTimelineBar,
    playTimeline: playTimeline,
    pauseTimeline: pauseTimeline,
    addProProp: addProProp,
    getKioskOptions: getKioskOptions,
    setKioskOptions: setKioskOptions
  };
})(window);
