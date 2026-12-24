/* Floorplan2Twin V1 — Demo Simulator & Live Home Assistant WebSocket Connector
 * Zero external dependencies. Exposes window.F2T.HAConnector.
 *
 * Security & Privacy:
 *  - Default mode is 100% local Demo Mode (zero network calls).
 *  - Live Home Assistant mode connects directly from the browser to the user's
 *    ws(s)://<host>/api/websocket endpoint.
 *  - Long-Lived Access Token (LLAT) is stored ONLY in browser localStorage
 *    under key "f2t_ha_config" (never sent anywhere except the user's HA URL).
 *  - Strictly READ-ONLY by default (allowControl = false). Light service calls
 *    are only sent when the user explicitly opts in via allowControl = true.
 */
(function (F2T) {
  "use strict";

  const STORAGE_KEY = "f2t_ha_config";

  function emptyDiscovered() {
    return {
      lights: [],
      climates: [],
      sensors: [],
      binary_sensors: [],
      media_players: []
    };
  }

  /**
   * Normalize user-supplied HA URL to a valid ws:// or wss:// /api/websocket URL.
   * @param {string} rawUrl
   * @returns {string}
   */
  function normalizeWsUrl(rawUrl) {
    let url = String(rawUrl || "").trim();
    if (!url) return "";
    url = url.replace(/\/+$/, "");
    if (/^https:\/\//i.test(url)) {
      url = "wss://" + url.slice(8);
    } else if (/^http:\/\//i.test(url)) {
      url = "ws://" + url.slice(7);
    } else if (!/^wss?:\/\//i.test(url)) {
      url = "ws://" + url;
    }
    if (!/\/api\/websocket$/i.test(url)) {
      url += "/api/websocket";
    }
    return url;
  }

  /**
   * Normalize a raw Home Assistant state object into Floorplan2Twin's entity shape.
   * Temperatures are always kept in °C, because the thermal lens is a °C scale.
   * @param {object} haObj
   * @param {boolean} [fahrenheit] - Home Assistant itself is set to °F (climate entities carry no unit)
   * @returns {object}
   */
  function normalizeHAEntity(haObj, fahrenheit) {
    const toC = function (f) { return Number(((Number(f) - 32) / 1.8).toFixed(1)); };
    const eid = haObj.entity_id || "";
    const domain = eid.split(".")[0];
    const st = haObj.state;
    const attrs = haObj.attributes || {};
    const out = {
      state: st,
      friendly_name: attrs.friendly_name || eid
    };

    if (domain === "light") {
      out.brightness = attrs.brightness != null
        ? Number(attrs.brightness)
        : (st === "on" ? 255 : 0);
    } else if (domain === "climate") {
      if (attrs.current_temperature != null) {
        out.current_temp = fahrenheit ? toC(attrs.current_temperature) : Number(attrs.current_temperature);
      }
      if (attrs.temperature != null) {
        out.target_temp = fahrenheit ? toC(attrs.temperature) : Number(attrs.temperature);
      }
      if (attrs.hvac_action != null) {
        out.hvac_action = attrs.hvac_action;
      }
    } else if (domain === "sensor") {
      const parsed = parseFloat(st);
      if (isFinite(parsed)) out.value = parsed;
      if (attrs.unit_of_measurement) out.unit = attrs.unit_of_measurement;
      if (out.unit === "°F" && out.value != null) {
        out.value = toC(out.value);
        out.state = String(out.value);
        out.unit = "°C";
      }
      if (attrs.device_class) out.device_class = attrs.device_class;
    } else if (domain === "binary_sensor") {
      if (attrs.device_class) out.device_class = attrs.device_class;
      if (attrs.distance_m != null) {
        out.distance_m = Number(attrs.distance_m);
      } else if (attrs.distance_cm != null) {
        out.distance_m = Number((Number(attrs.distance_cm) / 100).toFixed(2));
      } else if (attrs.distance != null) {
        const rawD = Number(attrs.distance);
        out.distance_m = rawD > 20 ? Number((rawD / 100).toFixed(2)) : Number(rawD.toFixed(2));
      }
    } else if (domain === "media_player") {
      if (attrs.volume_level != null) out.volume = Number(attrs.volume_level);
      if (attrs.media_title) out.media_title = attrs.media_title;
    }

    return out;
  }

  /**
   * Floorplan2Twin Demo Simulator & Live Home Assistant Connector
   * @constructor
   * @param {object} [options]
   * @param {function(object): void} [options.onStateChange]
   * @param {function(object): void} [options.onStatus]
   */
  function HAConnector(options) {
    const opts = options || {};
    this._onStateChange = typeof opts.onStateChange === "function" ? opts.onStateChange : function () {};
    this._onStatus = typeof opts.onStatus === "function" ? opts.onStatus : function () {};

    this._project = null;
    this._ws = null;
    this._msgId = 1;
    this._getStatesReqId = null;
    this._allowControl = false;
    this._retryTimer = null;
    this._retryCount = 0;
    this._pingTimer = null;
    this._lastMsgAt = 0;
    this._fahrenheit = false;
    this._haUrl = "";
    this._haToken = "";

    this._discovered = emptyDiscovered();
    this.state = {
      mode: "demo",
      connected: true,
      ambientOffsetC: 0,
      person: { active: true, x: 5.5, y: 2.0, z: 0.0 },
      entities: {}
    };
  }

  HAConnector.prototype._emitState = function () {
    this._onStateChange(this.state);
  };

  HAConnector.prototype._emitStatus = function (statusObj) {
    this._onStatus(statusObj);
  };

  HAConnector.prototype._ensureDemoState = function (project) {
    if (project) this._project = project;
    const activeProj = project || this._project;
    if (!this.state || !this.state.entities || Object.keys(this.state.entities).length === 0) {
      if (activeProj && F2T.createDemoState) {
        this.state = F2T.createDemoState(activeProj);
      }
    }
    this._refreshDemoDiscovered();
  };

  HAConnector.prototype._refreshDemoDiscovered = function () {
    if (this.state && this.state.mode === "ha") return;
    const disc = emptyDiscovered();
    const entities = (this.state && this.state.entities) || {};
    const keys = Object.keys(entities).sort();
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (k.indexOf("light.") === 0) disc.lights.push(k);
      else if (k.indexOf("climate.") === 0) disc.climates.push(k);
      else if (k.indexOf("sensor.") === 0) disc.sensors.push(k);
      else if (k.indexOf("binary_sensor.") === 0) disc.binary_sensors.push(k);
      else if (k.indexOf("media_player.") === 0) disc.media_players.push(k);
    }
    this._discovered = disc;
  };

  /**
   * Initialize or reset Demo Mode state for a given project.
   * If currently connected to Live HA, updates the project reference without disconnecting.
   * @param {object} project
   * @returns {object}
   */
  HAConnector.prototype.setProject = function (project) {
    this._project = project;
    if (this.state.mode !== "ha") {
      this.state = F2T.createDemoState ? F2T.createDemoState(project) : this.state;
      this._refreshDemoDiscovered();
      this._emitState();
    }
    return this.state;
  };

  HAConnector.prototype.getState = function () {
    return this.state;
  };

  HAConnector.prototype.getSavedConfig = function () {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return {
        url: parsed.url || "",
        token: parsed.token || "",
        allowControl: !!parsed.allowControl
      };
    } catch (_) {
      return null;
    }
  };

  HAConnector.prototype.clearSavedConfig = function () {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
  };

  HAConnector.prototype.setAllowControl = function (allow) {
    this._allowControl = !!allow;
    try {
      const saved = this.getSavedConfig();
      if (saved) {
        saved.allowControl = this._allowControl;
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
      }
    } catch (_) {}
    if (this.state.mode === "ha" && this.state.connected) {
      this._emitStatus({
        mode: "ha",
        connected: true,
        allowControl: this._allowControl,
        message: this._allowControl
          ? "Connected to Home Assistant (light control enabled)"
          : "Connected to Home Assistant (read-only)"
      });
    }
  };

  // ===========================================================================
  // DEMO MODE & INTERACTIVE CONTROLS
  // ===========================================================================

  /**
   * Toggle a room's light.
   * - Demo mode: toggles local state immediately.
   * - Live HA mode: calls `light.toggle` ONLY if `allowControl === true`.
   * @param {object} project
   * @param {string} roomId
   */
  HAConnector.prototype.toggleRoomLight = function (project, roomId) {
    const activeProj = project || this._project;
    if (!activeProj || !roomId) return;

    const rooms = activeProj.rooms || [];
    let room = null;
    for (let i = 0; i < rooms.length; i++) {
      if (rooms[i].id === roomId) { room = rooms[i]; break; }
    }
    if (!room) return;

    const entityId = (room.entities && room.entities.light) || ("light." + room.id);

    // Live Home Assistant Mode
    if (this.state.mode === "ha") {
      if (!(room.entities && room.entities.light)) {
        this._emitStatus({
          mode: "ha",
          connected: this.state.connected,
          allowControl: this._allowControl,
          level: "warn",
          message: "No light entity is bound to " + room.name + "."
        });
        return;
      }
      if (!this._allowControl) {
        this._emitStatus({
          mode: "ha",
          connected: this.state.connected,
          allowControl: false,
          level: "warn",
          message: "Read-only HA mode: enable 'Allow Light Control' to toggle " + entityId
        });
        return;
      }
      if (this._ws && this._ws.readyState === WebSocket.OPEN) {
        this._ws.send(JSON.stringify({
          id: this._msgId++,
          type: "call_service",
          domain: "light",
          service: "toggle",
          target: { entity_id: entityId }
        }));
        this._emitStatus({
          mode: "ha",
          connected: true,
          allowControl: true,
          message: "Sent light.toggle -> " + entityId
        });
      }
      return;
    }

    // Demo Mode
    this._ensureDemoState(activeProj);
    const cur = this.state.entities[entityId] || { state: "off", brightness: 0, friendly_name: room.name + " Light" };
    const nextOn = cur.state !== "on";
    this.state.entities[entityId] = {
      state: nextOn ? "on" : "off",
      brightness: nextOn ? 220 : 0,
      friendly_name: cur.friendly_name || (room.name + " Light")
    };
    this._refreshDemoDiscovered();
    this._emitState();
  };

  /**
   * Move the virtual person to (x, y[, z]) and recompute every mmWave radar cone in real time.
   * @param {object} project
   * @param {number} x
   * @param {number} y
   * @param {number} [z]
   */
  HAConnector.prototype.setPersonPosition = function (project, x, y, z) {
    const activeProj = project || this._project;
    this._ensureDemoState(activeProj);

    const px = Number(x);
    const py = Number(y);
    if (!isFinite(px) || !isFinite(py)) return;

    let pz = z != null && isFinite(Number(z)) ? Number(z) : null;
    if (pz == null && activeProj && Array.isArray(activeProj.rooms) && F2T.pointInPolygon2D) {
      // Match the room containing (px, py), preferring the room closest to current person z for 2-story homes
      const curZ = (this.state.person && this.state.person.z != null) ? Number(this.state.person.z) : 0;
      let bestZ = null;
      let bestDz = Infinity;
      for (let i = 0; i < activeProj.rooms.length; i++) {
        const r = activeProj.rooms[i];
        if (F2T.pointInPolygon2D(px, py, r.poly)) {
          const rz = Number(r.floor_z) || 0;
          const dz = Math.abs(rz - curZ);
          if (dz < bestDz) {
            bestDz = dz;
            bestZ = rz;
          }
        }
      }
      pz = bestZ != null ? bestZ : curZ;
    }
    if (pz == null) pz = 0;

    this.state.person = {
      active: true,
      x: Number(px.toFixed(2)),
      y: Number(py.toFixed(2)),
      z: Number(pz.toFixed(2))
    };

    // Recompute all mmWave radar devices (in Demo mode)
    if (this.state.mode !== "ha" && activeProj && Array.isArray(activeProj.devices) && F2T.evaluateRadar) {
      for (let i = 0; i < activeProj.devices.length; i++) {
        const dev = activeProj.devices[i];
        if (dev.kind !== "radar" || !dev.entity) continue;
        const res = F2T.evaluateRadar(dev, this.state.person);
        const prev = this.state.entities[dev.entity] || {};
        this.state.entities[dev.entity] = {
          state: res.detected ? "on" : "off",
          distance_m: res.distance_m,
          device_class: "occupancy",
          friendly_name: prev.friendly_name || dev.label
        };
      }
    }

    this._emitState();
  };

  /**
   * Toggle virtual person active/inactive and recompute radar cones.
   * @param {object} project
   * @param {boolean} active
   */
  HAConnector.prototype.setPersonActive = function (project, active) {
    const activeProj = project || this._project;
    this._ensureDemoState(activeProj);
    this.state.person = this.state.person || { active: true, x: 5.5, y: 2.0, z: 0.0 };
    this.state.person.active = !!active;

    if (this.state.mode !== "ha" && activeProj && Array.isArray(activeProj.devices) && F2T.evaluateRadar) {
      for (let i = 0; i < activeProj.devices.length; i++) {
        const dev = activeProj.devices[i];
        if (dev.kind !== "radar" || !dev.entity) continue;
        const res = F2T.evaluateRadar(dev, this.state.person);
        const prev = this.state.entities[dev.entity] || {};
        this.state.entities[dev.entity] = {
          state: res.detected ? "on" : "off",
          distance_m: res.distance_m,
          device_class: "occupancy",
          friendly_name: prev.friendly_name || dev.label
        };
      }
    }
    this._emitState();
  };

  /**
   * Shift simulated ambient temperature offset (deltaC) so Thermal X-Ray responds live.
   * @param {number} deltaC
   */
  HAConnector.prototype.setAmbientTempOffset = function (deltaC) {
    const offset = Number(deltaC) || 0;
    this.state.ambientOffsetC = offset;

    if (this.state.mode !== "ha" && this.state.entities) {
      const keys = Object.keys(this.state.entities);
      for (let i = 0; i < keys.length; i++) {
        const eid = keys[i];
        const ent = this.state.entities[eid];
        if (!ent) continue;

        if (eid.indexOf("climate.") === 0 && ent.current_temp != null) {
          if (ent._base_temp == null) ent._base_temp = Number(ent.current_temp);
          const nextT = Number((ent._base_temp + offset).toFixed(1));
          ent.current_temp = nextT;
          const tgt = ent.target_temp != null ? Number(ent.target_temp) : 21.0;
          const heating = nextT < tgt - 0.1;
          ent.hvac_action = heating ? "heating" : "idle";
          ent.state = heating ? "heat" : "auto";
        } else if (eid.indexOf("sensor.") === 0 && (ent.device_class === "temperature" || eid.indexOf("temp") !== -1)) {
          if (ent._base_temp == null) {
            const parsed = ent.value != null ? Number(ent.value) : parseFloat(ent.state);
            if (isFinite(parsed)) ent._base_temp = parsed;
          }
          if (ent._base_temp != null) {
            const nextT = Number((ent._base_temp + offset).toFixed(1));
            ent.value = nextT;
            ent.state = nextT.toFixed(1);
          }
        }
      }
    }

    this._emitState();
  };

  /**
   * Toggle the front door contact sensor in Demo Mode.
   * @param {object} [project]
   */
  HAConnector.prototype.toggleDoor = function (project) {
    const activeProj = project || this._project;
    if (this.state.mode === "ha") return;
    this._ensureDemoState(activeProj);

    let doorEntity = "binary_sensor.front_door";
    if (activeProj && Array.isArray(activeProj.devices)) {
      for (let i = 0; i < activeProj.devices.length; i++) {
        const d = activeProj.devices[i];
        if (d.kind === "sensor" && d.entity && d.entity.indexOf("door") !== -1) {
          doorEntity = d.entity;
          break;
        }
      }
    }

    const cur = this.state.entities[doorEntity] || { state: "off", device_class: "door", friendly_name: "Front Door" };
    cur.state = cur.state === "on" ? "off" : "on";
    this.state.entities[doorEntity] = cur;
    this._emitState();
  };

  /**
   * Toggle music playback across smart speakers in Demo Mode.
   * @param {object} [project]
   */
  HAConnector.prototype.toggleMusic = function (project) {
    const activeProj = project || this._project;
    if (this.state.mode === "ha") return;
    this._ensureDemoState(activeProj);

    const playerIds = [];
    const keys = Object.keys(this.state.entities);
    for (let i = 0; i < keys.length; i++) {
      if (keys[i].indexOf("media_player.") === 0) playerIds.push(keys[i]);
    }
    if (!playerIds.length) {
      playerIds.push("media_player.living_speaker");
      this.state.entities["media_player.living_speaker"] = {
        state: "idle",
        volume: 0.35,
        friendly_name: "Living Speaker"
      };
    }

    let anyPlaying = false;
    for (let i = 0; i < playerIds.length; i++) {
      if (this.state.entities[playerIds[i]].state === "playing") {
        anyPlaying = true;
        break;
      }
    }

    const nextState = anyPlaying ? "idle" : "playing";
    for (let i = 0; i < playerIds.length; i++) {
      const ent = this.state.entities[playerIds[i]];
      ent.state = nextState;
      ent.media_title = nextState === "playing" ? "Nordic Ambient Radio" : "";
    }
    this._emitState();
  };

  // ===========================================================================
  // LIVE HOME ASSISTANT WEBSOCKET MODE
  // ===========================================================================

  /**
   * Connect directly to a Home Assistant instance via its WebSocket API.
   * @param {string} url - e.g. "http://homeassistant.local:8123" or "wss://ha.example.com"
   * @param {string} token - Long-Lived Access Token (stored ONLY in localStorage)
   * @param {boolean} [allowControl=false] - Read-only by default
   * @param {boolean} [keepTrying=false] - Retry even if the first attempt fails (wall tablet start-up)
   */
  HAConnector.prototype.connectHA = function (url, token, allowControl, keepTrying) {
    const wsUrl = normalizeWsUrl(url);
    const cleanToken = String(token || "").trim();
    this._allowControl = !!allowControl;
    this._haUrl = String(url || "").trim();
    this._haToken = cleanToken;

    if (!wsUrl || !cleanToken) {
      this._emitStatus({
        mode: this.state.mode,
        connected: false,
        allowControl: this._allowControl,
        level: "error",
        message: "Please provide both a Home Assistant URL and Long-Lived Access Token."
      });
      return;
    }

    // Save config ONLY to browser localStorage under f2t_ha_config
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        url: this._haUrl,
        token: cleanToken,
        allowControl: this._allowControl
      }));
    } catch (_) {}

    this._closeSocket();
    this._retryCount = 0;
    if (keepTrying) this._enterOfflineState();
    else if (this.state.mode === "ha") this.state.connected = false;
    this._openSocket(wsUrl, cleanToken, !!keepTrying);
  };

  /** Show "no data yet" instead of simulated values while waiting for Home Assistant. */
  HAConnector.prototype._enterOfflineState = function () {
    this.state = {
      mode: "ha",
      connected: false,
      ambientOffsetC: 0,
      person: { active: false, x: 0, y: 0, z: 0 },
      entities: {}
    };
    this._emitState();
  };

  /** Close the socket and stop every timer that belongs to it. */
  HAConnector.prototype._closeSocket = function () {
    clearTimeout(this._retryTimer);
    clearInterval(this._pingTimer);
    this._retryTimer = null;
    this._pingTimer = null;
    const ws = this._ws;
    this._ws = null;
    if (ws) {
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
      try { ws.close(); } catch (_) {}
    }
  };

  HAConnector.prototype._scheduleReconnect = function (wsUrl, token) {
    const self = this;
    const delay = Math.min(30000, 1000 * Math.pow(2, this._retryCount++));
    clearTimeout(this._retryTimer);
    this._retryTimer = setTimeout(function () { self._openSocket(wsUrl, token, true); }, delay);
    this._emitStatus({
      mode: "ha",
      connected: false,
      allowControl: this._allowControl,
      level: "warn",
      message: "Connection to Home Assistant lost. Values may be old. Next try in " + Math.round(delay / 1000) + " s."
    });
  };

  HAConnector.prototype._openSocket = function (wsUrl, cleanToken, keepTrying) {
    const mixedHint = (window.location && window.location.protocol === "https:" && wsUrl.indexOf("ws://") === 0)
      ? " This page is https, so the browser blocks ws:// addresses. Use your https:// (wss://) Home Assistant address."
      : "";
    let authed = false;

    this._emitStatus({
      mode: "ha",
      connected: false,
      allowControl: this._allowControl,
      message: "Connecting to " + wsUrl + " ..."
    });

    const self = this;
    let ws;
    try {
      ws = new WebSocket(wsUrl);
    } catch (err) {
      this._emitStatus({
        mode: "demo",
        connected: false,
        allowControl: this._allowControl,
        level: "error",
        message: "WebSocket failed: " + (err && err.message ? err.message : String(err)) + mixedHint
      });
      return;
    }

    this._ws = ws;

    ws.onmessage = function (evt) {
      let msg;
      try {
        msg = JSON.parse(evt.data);
      } catch (_) {
        return;
      }
      self._lastMsgAt = Date.now();

      if (msg.type === "auth_required") {
        ws.send(JSON.stringify({
          type: "auth",
          access_token: cleanToken
        }));
        return;
      }

      if (msg.type === "auth_invalid") {
        if (self.state.mode === "ha") self.state.connected = false;
        self._emitStatus({
          mode: self.state.mode,
          connected: false,
          allowControl: self._allowControl,
          level: "error",
          message: "Home Assistant authentication failed: " + (msg.message || "invalid token")
        });
        self._closeSocket(); // a wrong token does not get better by retrying (HA would ban the IP)
        return;
      }

      if (msg.type === "auth_ok") {
        authed = true;
        self._retryCount = 0;
        self.state = {
          mode: "ha",
          connected: true,
          ambientOffsetC: 0,
          person: { active: false, x: 5.5, y: 2.0, z: 0.0 }, // never show the simulated person in live mode
          entities: {}
        };
        self._emitStatus({
          mode: "ha",
          connected: true,
          allowControl: self._allowControl,
          haVersion: msg.ha_version || "",
          message: self._allowControl
            ? "Connected to Home Assistant (light control enabled)"
            : "Connected to Home Assistant (read-only)"
        });

        // 1. Ask for the temperature unit, then fetch all current entity states
        self._getStatesReqId = null;
        self._getConfigReqId = self._msgId++;
        ws.send(JSON.stringify({ id: self._getConfigReqId, type: "get_config" }));

        // A Wi-Fi drop does not always close the socket, so check that HA still answers
        clearInterval(self._pingTimer);
        self._pingTimer = setInterval(function () {
          if (Date.now() - self._lastMsgAt > 45000) {
            try { ws.close(); } catch (_) {}
            ws.onclose && ws.onclose();
            return;
          }
          if (ws.readyState === 1) ws.send(JSON.stringify({ id: self._msgId++, type: "ping" }));
        }, 15000);

        // 2. Subscribe to real-time state_changed events
        ws.send(JSON.stringify({
          id: self._msgId++,
          type: "subscribe_events",
          event_type: "state_changed"
        }));
        return;
      }

      if (msg.type === "result" && msg.id === self._getConfigReqId) {
        const units = msg.success && msg.result && msg.result.unit_system;
        self._fahrenheit = !!(units && /F/.test(String(units.temperature || "")));
        self._getStatesReqId = self._msgId++;
        ws.send(JSON.stringify({ id: self._getStatesReqId, type: "get_states" }));
        return;
      }

      if (msg.type === "result" && msg.id === self._getStatesReqId && msg.success && Array.isArray(msg.result)) {
        const disc = emptyDiscovered();
        const nextEntities = {};
        for (let i = 0; i < msg.result.length; i++) {
          const item = msg.result[i];
          const eid = item.entity_id;
          if (!eid) continue;
          nextEntities[eid] = normalizeHAEntity(item, self._fahrenheit);
          if (eid.indexOf("light.") === 0) disc.lights.push(eid);
          else if (eid.indexOf("climate.") === 0) disc.climates.push(eid);
          else if (eid.indexOf("sensor.") === 0) disc.sensors.push(eid);
          else if (eid.indexOf("binary_sensor.") === 0) disc.binary_sensors.push(eid);
          else if (eid.indexOf("media_player.") === 0) disc.media_players.push(eid);
        }
        disc.lights.sort();
        disc.climates.sort();
        disc.sensors.sort();
        disc.binary_sensors.sort();
        disc.media_players.sort();

        self._discovered = disc;
        self.state.entities = nextEntities;
        self._emitStatus({
          mode: "ha",
          connected: true,
          allowControl: self._allowControl,
          entityCount: msg.result.length,
          message: "Live HA synced (" + msg.result.length + " entities · " + (self._allowControl ? "control ON" : "read-only") + ")"
        });
        self._emitState();
        return;
      }

      if (msg.type === "event" && msg.event && msg.event.event_type === "state_changed") {
        const data = msg.event.data;
        if (data && data.entity_id) {
          if (data.new_state) self.state.entities[data.entity_id] = normalizeHAEntity(data.new_state, self._fahrenheit);
          else delete self.state.entities[data.entity_id];
          self._emitState();
        }
      }
    };

    ws.onerror = function () {
      if (authed || keepTrying) return; // onclose follows and schedules the next try
      self._emitStatus({
        mode: self.state.mode,
        connected: false,
        allowControl: self._allowControl,
        level: "error",
        message: "Unable to connect to Home Assistant WebSocket (" + wsUrl + "). Check the address, that Home Assistant is running, and the network." + mixedHint
      });
    };

    ws.onclose = function () {
      if (self._ws !== ws) return;
      self._closeSocket();
      if (authed || keepTrying) {
        self.state.connected = false;
        self._scheduleReconnect(wsUrl, cleanToken);
        self._emitState();
      }
    };
  };

  /**
   * Disconnect from Home Assistant and return cleanly to Demo Mode.
   */
  HAConnector.prototype.disconnectHA = function () {
    this._closeSocket();

    if (this._project && F2T.createDemoState) {
      this.state = F2T.createDemoState(this._project);
    } else {
      this.state.mode = "demo";
      this.state.connected = true;
    }
    this._refreshDemoDiscovered();

    this._emitStatus({
      mode: "demo",
      connected: true,
      allowControl: false,
      message: "Demo Mode (local simulator active)"
    });
    this._emitState();
  };

  /**
   * Return categorized entity ID lists for populating Inspector dropdowns.
   * @returns {{ lights: string[], climates: string[], sensors: string[], binary_sensors: string[], media_players: string[] }}
   */
  HAConnector.prototype.getDiscoveredEntities = function () {
    return {
      lights: this._discovered.lights.slice(),
      climates: this._discovered.climates.slice(),
      sensors: this._discovered.sensors.slice(),
      binary_sensors: this._discovered.binary_sensors.slice(),
      media_players: this._discovered.media_players.slice()
    };
  };

  F2T.HAConnector = HAConnector;
})(window.F2T = window.F2T || {});
