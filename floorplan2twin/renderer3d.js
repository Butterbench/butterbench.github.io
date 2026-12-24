/* Floorplan2Twin V1 — Pure Canvas 3D Isometric Digital Twin Renderer
 * Zero external dependencies. Exposes window.F2T.Renderer3D.
 * Features:
 *  - Crisp DPR-scaled 3D isometric projection with smooth camera preset interpolation
 *  - Multi-story & split-level depth-sorted floor slabs, cutaway walls, furniture, stairs, windows & doors
 *  - X-Ray modes: architecture, thermal, acoustic, fleet
 *  - Themes: dark (architectural midnight) & blueprint (classic cyanotype CAD)
 *  - Live glowing room light pools, animated mmWave radar fans, acoustic wave rings & coupling arcs,
 *    and visible/draggable virtual person beacon
 */
(function (F2T) {
  "use strict";

  const CAMERA_PRESETS = {
    iso:     { yaw: -0.56, pitch: 0.72, zoomMul: 1.00, panX: 0, panY: 0 },
    top:     { yaw:  0.00, pitch: 0.04, zoomMul: 1.08, panX: 0, panY: 0 },
    cutaway: { yaw: -0.96, pitch: 1.12, zoomMul: 1.06, panX: 0, panY: 14 },
    front:   { yaw:  0.00, pitch: 1.32, zoomMul: 1.05, panX: 0, panY: 22 }
  };

  const THEMES = {
    dark: {
      bgInner: "#142238",
      bgOuter: "#070c14",
      grid: "rgba(148, 163, 184, 0.075)",
      gridMajor: "rgba(56, 189, 248, 0.13)",
      slabSide: "#0f172a",
      slabStroke: "rgba(148, 163, 184, 0.36)",
      wallTop: "rgba(148, 163, 184, 0.24)",
      wallSideA: "rgba(100, 116, 139, 0.20)",
      wallSideB: "rgba(71, 85, 105, 0.26)",
      wallStroke: "rgba(148, 163, 184, 0.42)",
      labelText: "#f8fafc",
      labelSub: "#cbd5e1",
      pillBg: "rgba(11, 17, 29, 0.84)",
      pillBorder: "rgba(148, 163, 184, 0.34)",
      selectedStroke: "#38bdf8",
      acousticStrong: "#c084fc",
      radarIdleFill: "rgba(56, 189, 248, 0.16)",
      radarIdleStroke: "rgba(56, 189, 248, 0.65)",
      radarHotFill: "rgba(249, 115, 22, 0.30)",
      radarHotStroke: "#fb923c"
    },
    blueprint: {
      bgInner: "#103563",
      bgOuter: "#071b36",
      grid: "rgba(186, 230, 253, 0.11)",
      gridMajor: "rgba(125, 211, 252, 0.24)",
      slabSide: "#0b2547",
      slabStroke: "rgba(186, 230, 253, 0.65)",
      wallTop: "rgba(186, 230, 253, 0.22)",
      wallSideA: "rgba(56, 189, 248, 0.15)",
      wallSideB: "rgba(14, 116, 144, 0.22)",
      wallStroke: "rgba(224, 242, 254, 0.68)",
      labelText: "#f0f9ff",
      labelSub: "#bae6fd",
      pillBg: "rgba(7, 27, 54, 0.88)",
      pillBorder: "rgba(125, 211, 252, 0.55)",
      selectedStroke: "#fde047",
      acousticStrong: "#e879f9",
      radarIdleFill: "rgba(125, 211, 252, 0.18)",
      radarIdleStroke: "rgba(186, 230, 253, 0.82)",
      radarHotFill: "rgba(251, 146, 60, 0.36)",
      radarHotStroke: "#fdba74"
    }
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function hexToRgb(hex) {
    if (!hex || typeof hex !== "string") return [71, 85, 105];
    const clean = hex.replace("#", "").trim();
    if (clean.length === 3) {
      return [
        parseInt(clean[0] + clean[0], 16) || 71,
        parseInt(clean[1] + clean[1], 16) || 85,
        parseInt(clean[2] + clean[2], 16) || 105
      ];
    }
    if (clean.length === 6) {
      return [
        parseInt(clean.slice(0, 2), 16) || 71,
        parseInt(clean.slice(2, 4), 16) || 85,
        parseInt(clean.slice(4, 6), 16) || 105
      ];
    }
    return [71, 85, 105];
  }

  function rgba(rgb, a) {
    return "rgba(" + Math.round(rgb[0]) + "," + Math.round(rgb[1]) + "," + Math.round(rgb[2]) + "," + a + ")";
  }

  function shadeRgb(rgb, factor) {
    return [
      clamp(rgb[0] * factor, 0, 255),
      clamp(rgb[1] * factor, 0, 255),
      clamp(rgb[2] * factor, 0, 255)
    ];
  }

  /**
   * Smooth blue -> cyan -> emerald -> amber -> red thermal color ramp.
   * @param {number|null} tempC
   * @param {number} alpha
   * @returns {{ fill: string, solid: string }}
   */
  function thermalColor(tempC, alpha) {
    if (tempC == null || !isFinite(tempC)) {
      return { fill: "rgba(51,65,85," + (alpha * 0.7) + ")", solid: "#94a3b8" };
    }
    // Stops: 16°C deep blue, 18.5°C cyan, 20.5°C emerald, 22.2°C amber, 24.5°C coral-red
    const stops = [
      { t: 16.0, c: [59, 130, 246] },
      { t: 18.5, c: [56, 189, 248] },
      { t: 20.5, c: [52, 211, 153] },
      { t: 22.2, c: [251, 191, 36] },
      { t: 24.5, c: [248, 113, 113] }
    ];
    let rgb = stops[stops.length - 1].c;
    if (tempC <= stops[0].t) {
      rgb = stops[0].c;
    } else {
      for (let i = 0; i < stops.length - 1; i++) {
        const a = stops[i], b = stops[i + 1];
        if (tempC >= a.t && tempC <= b.t) {
          const k = (tempC - a.t) / (b.t - a.t);
          rgb = [
            lerp(a.c[0], b.c[0], k),
            lerp(a.c[1], b.c[1], k),
            lerp(a.c[2], b.c[2], k)
          ];
          break;
        }
      }
    }
    return {
      fill: rgba(rgb, alpha),
      solid: rgba(rgb, 1)
    };
  }

  function centroid2D(poly) {
    if (!Array.isArray(poly) || !poly.length) return [0, 0];
    let sx = 0, sy = 0;
    for (let i = 0; i < poly.length; i++) {
      sx += poly[i][0];
      sy += poly[i][1];
    }
    return [sx / poly.length, sy / poly.length];
  }

  function pointInScreenPoly(px, py, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].x, yi = pts[i].y;
      const xj = pts[j].x, yj = pts[j].y;
      const hit = ((yi > py) !== (yj > py)) &&
        (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-6) + xi);
      if (hit) inside = !inside;
    }
    return inside;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  /**
   * Main 3D Isometric Digital Twin Renderer
   * @constructor
   * @param {HTMLCanvasElement} canvas
   * @param {object} [options]
   */
  function Renderer3D(canvas, options) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.options = options || {};

    this.project = null;
    this.state = null;
    this.xray = this.options.xray || "architecture";
    this.theme = this.options.theme || "dark";
    this.floorFilter = this.options.floorFilter || "all";
    this.selectedRoomId = null;
    this.autoOrbit = !!this.options.autoOrbit;
    this.showWalls = this.options.showWalls !== false;
    this.showFurniture = this.options.showFurniture !== false;

    this._roomClickCb = typeof this.options.onRoomClick === "function" ? this.options.onRoomClick : null;
    this._personDragCb = typeof this.options.onPersonDrag === "function" ? this.options.onPersonDrag : null;

    // Bounding box & camera center
    this.bounds = { minX: 0, maxX: 10, minY: 0, maxY: 6, minZ: 0, maxZ: 2.7 };
    this.cx = 5;
    this.cy = 3;
    this.cz = 0.8;
    this.baseZoom = 48;

    // Live camera state & smooth interpolation targets
    this.yaw = CAMERA_PRESETS.iso.yaw;
    this.pitch = CAMERA_PRESETS.iso.pitch;
    this.zoom = 48;
    this.panX = 0;
    this.panY = 0;
    this._targetCam = null;

    // Interaction state
    this._dragging = false;
    this._dragMode = "orbit"; // "orbit" | "pan" | "person"
    this._dragDist = 0;
    this._lastX = 0;
    this._lastY = 0;
    this._hoverRoomId = null;
    this._hitPolys = [];
    this._personScreen = null;

    // Animation loop state
    this._rafId = null;
    this._running = false;
    this._phase = 0;
    this._lastFrameTime = 0;

    // Bind events
    this._bindEvents();
    this.resize();
  }

  Renderer3D.prototype._bindEvents = function () {
    const self = this;
    const canvas = this.canvas;

    this._onResize = function () { self.resize(); };
    window.addEventListener("resize", this._onResize);

    this._onPointerDown = function (e) {
      if (e.button === 2) e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      self._dragging = true;
      self._dragDist = 0;
      self._lastX = e.clientX;
      self._lastY = e.clientY;
      self._targetCam = null; // user takes manual control

      // Check if user grabbed the virtual person marker (when person drag callback is active)
      if (self._personDragCb && self._personScreen && self.state && self.state.person && self.state.person.active) {
        const dPerson = Math.hypot(px - self._personScreen.x, py - self._personScreen.y);
        if (dPerson <= 20) {
          self._dragMode = "person";
          canvas.style.cursor = "move";
          return;
        }
      }

      if (e.shiftKey || e.button === 2 || e.button === 1) {
        self._dragMode = "pan";
        canvas.style.cursor = "move";
      } else {
        self._dragMode = "orbit";
        canvas.style.cursor = "grabbing";
      }
    };

    this._onPointerMove = function (e) {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      if (!self._dragging) {
        // Hover cursor feedback over person or rooms
        let cursor = "grab";
        if (self._personDragCb && self._personScreen && self.state && self.state.person && self.state.person.active) {
          if (Math.hypot(px - self._personScreen.x, py - self._personScreen.y) <= 20) {
            cursor = "move";
          }
        }
        let hoverId = null;
        for (let i = self._hitPolys.length - 1; i >= 0; i--) {
          if (pointInScreenPoly(px, py, self._hitPolys[i].pts)) {
            hoverId = self._hitPolys[i].id;
            break;
          }
        }
        self._hoverRoomId = hoverId;
        if (cursor === "grab" && hoverId) cursor = "pointer";
        canvas.style.cursor = cursor;
        return;
      }

      const dx = e.clientX - self._lastX;
      const dy = e.clientY - self._lastY;
      self._dragDist += Math.hypot(dx, dy);
      self._lastX = e.clientX;
      self._lastY = e.clientY;

      if (self._dragMode === "person") {
        const worldPt = self._unprojectToPlane(px, py, (self.state && self.state.person ? self.state.person.z : 0) || 0);
        if (worldPt && self._personDragCb) {
          self._personDragCb(worldPt.x, worldPt.y);
        }
      } else if (self._dragMode === "pan") {
        self.panX += dx;
        self.panY += dy;
      } else {
        self.yaw += dx * 0.0075;
        self.pitch = clamp(self.pitch + dy * 0.0075, 0.03, 1.48);
      }

      if (!self._running) self.renderOnce();
    };

    this._onPointerUp = function (e) {
      if (!self._dragging) return;
      const wasClick = self._dragDist < 5 && self._dragMode !== "person";
      self._dragging = false;
      canvas.style.cursor = "grab";

      if (wasClick) {
        const rect = canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        for (let i = self._hitPolys.length - 1; i >= 0; i--) {
          if (pointInScreenPoly(px, py, self._hitPolys[i].pts)) {
            const roomId = self._hitPolys[i].id;
            self.selectedRoomId = roomId;
            if (self._roomClickCb) self._roomClickCb(roomId);
            if (!self._running) self.renderOnce();
            break;
          }
        }
      }
    };

    this._onWheel = function (e) {
      e.preventDefault();
      self._targetCam = null;
      const factor = e.deltaY > 0 ? 0.91 : 1.09;
      self.zoom = clamp(self.zoom * factor, self.baseZoom * 0.42, self.baseZoom * 2.8);
      if (!self._running) self.renderOnce();
    };

    this._onContextMenu = function (e) { e.preventDefault(); };

    // Basic touch orbit & pinch zoom
    this._touchPinchDist = null;
    this._onTouchStart = function (e) {
      if (e.touches.length === 1) {
        self._dragging = true;
        self._dragMode = "orbit";
        self._dragDist = 0;
        self._lastX = e.touches[0].clientX;
        self._lastY = e.touches[0].clientY;
        self._targetCam = null;
      } else if (e.touches.length === 2) {
        self._dragging = false;
        self._touchPinchDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    };
    this._onTouchMove = function (e) {
      if (e.touches.length === 1 && self._dragging) {
        e.preventDefault();
        const dx = e.touches[0].clientX - self._lastX;
        const dy = e.touches[0].clientY - self._lastY;
        self._dragDist += Math.hypot(dx, dy);
        self._lastX = e.touches[0].clientX;
        self._lastY = e.touches[0].clientY;
        self.yaw += dx * 0.008;
        self.pitch = clamp(self.pitch + dy * 0.008, 0.03, 1.48);
        if (!self._running) self.renderOnce();
      } else if (e.touches.length === 2 && self._touchPinchDist) {
        e.preventDefault();
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        self.zoom = clamp(self.zoom * (d / self._touchPinchDist), self.baseZoom * 0.42, self.baseZoom * 2.8);
        self._touchPinchDist = d;
        if (!self._running) self.renderOnce();
      }
    };
    this._onTouchEnd = function () {
      self._dragging = false;
      self._touchPinchDist = null;
    };

    canvas.addEventListener("mousedown", this._onPointerDown);
    window.addEventListener("mousemove", this._onPointerMove);
    window.addEventListener("mouseup", this._onPointerUp);
    canvas.addEventListener("wheel", this._onWheel, { passive: false });
    canvas.addEventListener("contextmenu", this._onContextMenu);
    canvas.addEventListener("touchstart", this._onTouchStart, { passive: true });
    canvas.addEventListener("touchmove", this._onTouchMove, { passive: false });
    canvas.addEventListener("touchend", this._onTouchEnd);
  };

  Renderer3D.prototype.destroy = function () {
    this.stop();
    window.removeEventListener("resize", this._onResize);
    this.canvas.removeEventListener("mousedown", this._onPointerDown);
    window.removeEventListener("mousemove", this._onPointerMove);
    window.removeEventListener("mouseup", this._onPointerUp);
    this.canvas.removeEventListener("wheel", this._onWheel);
    this.canvas.removeEventListener("contextmenu", this._onContextMenu);
    this.canvas.removeEventListener("touchstart", this._onTouchStart);
    this.canvas.removeEventListener("touchmove", this._onTouchMove);
    this.canvas.removeEventListener("touchend", this._onTouchEnd);
  };

  Renderer3D.prototype.resize = function () {
    const parent = this.canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width || this.canvas.clientWidth || 640));
    const h = Math.max(1, Math.floor(rect.height || this.canvas.clientHeight || 480));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.width = w;
    this.height = h;
    this.dpr = dpr;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (this.project) {
      const prevBase = this.baseZoom || 48;
      const ratio = this.zoom / prevBase;
      this._computeAutoFit();
      this.zoom = clamp(this.baseZoom * ratio, this.baseZoom * 0.42, this.baseZoom * 2.8);
    }
    if (!this._running && this.project) this.renderOnce();
  };

  Renderer3D.prototype._computeBounds = function () {
    const proj = this.project;
    if (!proj) return;
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;

    const rooms = proj.rooms || [];
    for (let i = 0; i < rooms.length; i++) {
      const r = rooms[i];
      const fz = Number(r.floor_z) || 0;
      const wh = Number(r.wall_h) || 2.6;
      if (fz < minZ) minZ = fz;
      if (fz + wh > maxZ) maxZ = fz + wh;
      const poly = r.poly || [];
      for (let j = 0; j < poly.length; j++) {
        const px = poly[j][0], py = poly[j][1];
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }

    const props = proj.props || [];
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.x < minX) minX = p.x;
      if (p.x + p.w > maxX) maxX = p.x + p.w;
      if (p.y < minY) minY = p.y;
      if (p.y + p.d > maxY) maxY = p.y + p.d;
      if (p.z < minZ) minZ = p.z;
      if (p.z + p.h > maxZ) maxZ = p.z + p.h;
    }

    if (!isFinite(minX)) {
      minX = 0; maxX = 10; minY = 0; maxY = 6; minZ = 0; maxZ = 2.6;
    }

    this.bounds = { minX: minX, maxX: maxX, minY: minY, maxY: maxY, minZ: minZ, maxZ: maxZ };
    this.cx = (minX + maxX) * 0.5;
    this.cy = (minY + maxY) * 0.5;
    this.cz = minZ + (maxZ - minZ) * 0.36;
  };

  Renderer3D.prototype._computeAutoFit = function () {
    const b = this.bounds;
    const spanX = Math.max(2.0, b.maxX - b.minX);
    const spanY = Math.max(2.0, b.maxY - b.minY);
    const spanZ = Math.max(1.5, b.maxZ - b.minZ);
    const diag = Math.hypot(spanX, spanY) + spanZ * 0.55;
    const minDim = Math.min(this.width || 800, this.height || 600);
    this.baseZoom = clamp((minDim * 0.72) / diag, 20, 95);
  };

  Renderer3D.prototype.setProject = function (project) {
    const isNewModel = !this.project || !project || this.project.name !== project.name ||
      (this.project.rooms && project.rooms && this.project.rooms.length !== project.rooms.length);
    this.project = project;
    this._computeBounds();
    this._computeAutoFit();
    if (isNewModel) {
      this.zoom = this.baseZoom;
      this.panX = 0;
      this.panY = 0;
    }
    if (!this._running) this.renderOnce();
  };

  Renderer3D.prototype.setState = function (state) {
    this.state = state;
    if (!this._running) this.renderOnce();
  };

  Renderer3D.prototype.setXRay = function (mode) {
    if (mode === "arch") mode = "architecture";
    if (mode === "architecture" || mode === "thermal" || mode === "acoustic" || mode === "fleet") {
      this.xray = mode;
      if (!this._running) this.renderOnce();
    }
  };

  Renderer3D.prototype.setTheme = function (theme) {
    this.theme = theme === "blueprint" ? "blueprint" : "dark";
    if (!this._running) this.renderOnce();
  };

  Renderer3D.prototype.setFloorFilter = function (mode) {
    if (mode === "all" || mode === "ground" || mode === "upper") {
      this.floorFilter = mode;
      if (!this._running) this.renderOnce();
    }
  };

  Renderer3D.prototype.getFloorFilter = function () {
    return this.floorFilter;
  };

  Renderer3D.prototype._matchesFloorFilter = function (z) {
    if (this.floorFilter === "all") return true;
    const val = Number(z) || 0;
    if (this.floorFilter === "ground") return val < 1.5;
    if (this.floorFilter === "upper") return val >= 1.5;
    return true;
  };

  /**
   * Export the current 3D view as a crisp high-DPI (default 2x Retina) PNG data URL
   * without disturbing the live interactive canvas.
   * @param {number} [scale=2]
   * @returns {string}
   */
  Renderer3D.prototype.captureSnapshotDataURL = function (scale) {
    const s = Math.max(1, Math.min(Number(scale) || 2, 3));
    const w = Math.max(1, Math.floor(this.width || this.canvas.clientWidth || 1280));
    const h = Math.max(1, Math.floor(this.height || this.canvas.clientHeight || 720));
    const offscreen = document.createElement("canvas");
    offscreen.width = Math.round(w * s);
    offscreen.height = Math.round(h * s);
    const offCtx = offscreen.getContext("2d");

    const origCanvas = this.canvas;
    const origCtx = this.ctx;
    const origDpr = this.dpr;
    const origHitPolys = this._hitPolys;
    const origPersonScreen = this._personScreen;

    try {
      this.canvas = offscreen;
      this.ctx = offCtx;
      this.dpr = s;
      offCtx.setTransform(s, 0, 0, s, 0, 0);
      this.renderOnce();
      return offscreen.toDataURL("image/png");
    } finally {
      this.canvas = origCanvas;
      this.ctx = origCtx;
      this.dpr = origDpr;
      this._hitPolys = origHitPolys;
      this._personScreen = origPersonScreen;
    }
  };

  Renderer3D.prototype.setCameraPreset = function (name) {
    const preset = CAMERA_PRESETS[name] || CAMERA_PRESETS.iso;
    this._targetCam = {
      yaw: preset.yaw,
      pitch: preset.pitch,
      zoom: this.baseZoom * preset.zoomMul,
      panX: preset.panX,
      panY: preset.panY
    };
    if (!this._running) {
      this.yaw = this._targetCam.yaw;
      this.pitch = this._targetCam.pitch;
      this.zoom = this._targetCam.zoom;
      this.panX = this._targetCam.panX;
      this.panY = this._targetCam.panY;
      this._targetCam = null;
      this.renderOnce();
    }
  };

  Renderer3D.prototype.setAutoOrbit = function (enabled) {
    this.autoOrbit = !!enabled;
  };

  Renderer3D.prototype.setSelectedRoom = function (roomId) {
    this.selectedRoomId = roomId || null;
    if (!this._running) this.renderOnce();
  };

  Renderer3D.prototype.onRoomClick = function (cb) {
    this._roomClickCb = typeof cb === "function" ? cb : null;
  };

  Renderer3D.prototype.onPersonDrag = function (cb) {
    this._personDragCb = typeof cb === "function" ? cb : null;
  };

  Renderer3D.prototype.start = function () {
    if (this._running) return;
    this._running = true;
    this._lastFrameTime = performance.now();
    const self = this;
    function tick(now) {
      if (!self._running) return;
      const dt = Math.max(0, Math.min((now - self._lastFrameTime) / 1000, 0.05));
      self._lastFrameTime = now;
      self._phase += dt * 2.2;

      // Smooth camera preset transition
      if (self._targetCam) {
        const k = Math.min(1, dt * 7.5);
        self.yaw = lerp(self.yaw, self._targetCam.yaw, k);
        self.pitch = lerp(self.pitch, self._targetCam.pitch, k);
        self.zoom = lerp(self.zoom, self._targetCam.zoom, k);
        self.panX = lerp(self.panX, self._targetCam.panX, k);
        self.panY = lerp(self.panY, self._targetCam.panY, k);
        if (
          Math.abs(self.yaw - self._targetCam.yaw) < 0.002 &&
          Math.abs(self.pitch - self._targetCam.pitch) < 0.002 &&
          Math.abs(self.zoom - self._targetCam.zoom) < 0.15
        ) {
          self.yaw = self._targetCam.yaw;
          self.pitch = self._targetCam.pitch;
          self.zoom = self._targetCam.zoom;
          self.panX = self._targetCam.panX;
          self.panY = self._targetCam.panY;
          self._targetCam = null;
        }
      } else if (self.autoOrbit && !self._dragging) {
        self.yaw += dt * 0.22;
      }

      self.renderOnce();
      self._rafId = requestAnimationFrame(tick);
    }
    this._rafId = requestAnimationFrame(tick);
  };

  Renderer3D.prototype.stop = function () {
    this._running = false;
    if (this._rafId != null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  };

  /**
   * Project 3D world meters (x, y, z) -> 2D screen coordinates + camera depth.
   * Larger `depth` = closer to camera = drawn later.
   */
  Renderer3D.prototype.projectPoint = function (x, y, z) {
    const dx = x - this.cx;
    const dy = -(y - this.cy); // +Y north -> up on screen when yaw=0
    const dz = z - this.cz;

    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const rx = dx * cy - dy * sy;
    const ry = dx * sy + dy * cy;

    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const sy2 = ry * cp - dz * sp;
    const depth = ry * sp + dz * cp;

    return {
      x: this.width * 0.5 + this.panX + rx * this.zoom,
      y: this.height * 0.52 + this.panY + sy2 * this.zoom,
      depth: depth
    };
  };

  /**
   * Inverse-project a screen point onto horizontal plane z = targetZ.
   */
  Renderer3D.prototype._unprojectToPlane = function (sx, sy, targetZ) {
    const cp = Math.cos(this.pitch);
    if (Math.abs(cp) < 0.08) return null;
    const dz = targetZ - this.cz;
    const rx = (sx - (this.width * 0.5 + this.panX)) / this.zoom;
    const sy2 = (sy - (this.height * 0.52 + this.panY)) / this.zoom;
    const ry = (sy2 + dz * Math.sin(this.pitch)) / cp;

    const cy = Math.cos(this.yaw), syaw = Math.sin(this.yaw);
    const dx = rx * cy + ry * syaw;
    const dy = -rx * syaw + ry * cy;
    return {
      x: Number((this.cx + dx).toFixed(2)),
      y: Number((this.cy - dy).toFixed(2))
    };
  };

  Renderer3D.prototype._getViewVector = function () {
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const sp = Math.sin(this.pitch), cp = Math.cos(this.pitch);
    return { x: sy * sp, y: -cy * sp, z: cp };
  };

  Renderer3D.prototype._getEntity = function (entityId) {
    if (!entityId || !this.state || !this.state.entities) return null;
    return this.state.entities[entityId] || null;
  };

  Renderer3D.prototype._isRoomLightOn = function (room) {
    const entId = room && room.entities && room.entities.light;
    const ent = this._getEntity(entId);
    return !!(ent && ent.state === "on");
  };

  Renderer3D.prototype._getRoomBrightness = function (room) {
    const entId = room && room.entities && room.entities.light;
    const ent = this._getEntity(entId);
    if (!ent || ent.state !== "on") return 0;
    const b = ent.brightness != null ? Number(ent.brightness) : 220;
    return clamp(b / 255, 0.25, 1.0);
  };

  Renderer3D.prototype._getRoomTempInfo = function (room) {
    const ents = (room && room.entities) || {};
    const climate = this._getEntity(ents.climate);
    const sensor = this._getEntity(ents.temp);
    let current = null;
    let target = null;
    let heating = false;

    if (climate && climate.current_temp != null && isFinite(Number(climate.current_temp))) {
      current = Number(climate.current_temp);
      if (climate.target_temp != null && isFinite(Number(climate.target_temp))) {
        target = Number(climate.target_temp);
      }
      heating = climate.hvac_action === "heating" ||
        (climate.state === "heat" && target != null && current < target - 0.1);
    } else if (sensor) {
      const parsed = sensor.value != null ? Number(sensor.value) : parseFloat(sensor.state);
      if (isFinite(parsed)) current = parsed;
    }

    return { current: current, target: target, heating: heating };
  };

  Renderer3D.prototype.getMetrics = function () {
    const proj = this.project;
    if (!proj) {
      return { roomCount: 0, totalAreaM2: 0, lightsOn: 0, activeRadars: 0 };
    }
    const rooms = proj.rooms || [];
    const devices = proj.devices || [];
    let totalArea = 0;
    const countedLights = {};
    let lightsOn = 0;

    for (let i = 0; i < rooms.length; i++) {
      const r = rooms[i];
      totalArea += F2T.computeArea ? F2T.computeArea(r.poly) : 0;
      const lId = r.entities && r.entities.light;
      if (lId && !countedLights[lId]) {
        countedLights[lId] = true;
        const ent = this._getEntity(lId);
        if (ent && ent.state === "on") lightsOn++;
      }
    }

    let activeRadars = 0;
    for (let i = 0; i < devices.length; i++) {
      const d = devices[i];
      if (d.kind === "light" && d.entity && !countedLights[d.entity]) {
        countedLights[d.entity] = true;
        const ent = this._getEntity(d.entity);
        if (ent && ent.state === "on") lightsOn++;
      }
      if (d.kind === "radar" && d.entity) {
        const ent = this._getEntity(d.entity);
        if (ent && ent.state === "on") activeRadars++;
      }
    }

    return {
      roomCount: rooms.length,
      totalAreaM2: Number(totalArea.toFixed(1)),
      lightsOn: lightsOn,
      activeRadars: activeRadars
    };
  };

  // ---------------------------------------------------------------------------
  // Low-level drawing primitives
  // ---------------------------------------------------------------------------
  Renderer3D.prototype._drawPoly = function (pts, fill, stroke, lw) {
    if (!pts || pts.length < 2) return;
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw || 1;
      ctx.lineJoin = "round";
      ctx.stroke();
    }
  };

  /**
   * Draw an axis-aligned 3D box prism with view-culled faces & directional shading.
   */
  Renderer3D.prototype._drawBoxPrism = function (x, y, z, w, d, h, baseRgb, alpha, strokeColor, lw) {
    const ctx = this.ctx;
    const v = this._getViewVector();
    const x1 = x + w, y1 = y + d, z1 = z + h;

    const p000 = this.projectPoint(x,  y,  z);
    const p100 = this.projectPoint(x1, y,  z);
    const p110 = this.projectPoint(x1, y1, z);
    const p010 = this.projectPoint(x,  y1, z);

    const p001 = this.projectPoint(x,  y,  z1);
    const p101 = this.projectPoint(x1, y,  z1);
    const p111 = this.projectPoint(x1, y1, z1);
    const p011 = this.projectPoint(x,  y1, z1);

    ctx.save();
    ctx.globalAlpha = alpha != null ? alpha : 1;

    // Only draw the visible side faces (dot(normal, viewVector) > 0)
    if (h > 0.01) {
      if (v.y < 0) { // South face (normal 0, -1, 0)
        this._drawPoly([p000, p100, p101, p001], rgba(shadeRgb(baseRgb, 0.78), 0.94), strokeColor, lw);
      }
      if (v.y > 0) { // North face (normal 0, +1, 0)
        this._drawPoly([p110, p010, p011, p111], rgba(shadeRgb(baseRgb, 0.64), 0.94), strokeColor, lw);
      }
      if (v.x < 0) { // West face (normal -1, 0, 0)
        this._drawPoly([p010, p000, p001, p011], rgba(shadeRgb(baseRgb, 0.70), 0.94), strokeColor, lw);
      }
      if (v.x > 0) { // East face (normal +1, 0, 0)
        this._drawPoly([p100, p110, p111, p101], rgba(shadeRgb(baseRgb, 0.86), 0.94), strokeColor, lw);
      }
    }

    // Top face
    if (v.z >= -0.05) {
      this._drawPoly([p001, p101, p111, p011], rgba(shadeRgb(baseRgb, 1.08), 0.96), strokeColor, lw);
    }

    ctx.restore();
  };

  Renderer3D.prototype._drawBackgroundAndGrid = function (pal) {
    const ctx = this.ctx;
    const w = this.width, h = this.height;

    const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    grad.addColorStop(0, pal.bgInner);
    grad.addColorStop(1, pal.bgOuter);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle 1m architectural ground grid
    const b = this.bounds;
    const pad = 2;
    const gx0 = Math.floor(b.minX) - pad;
    const gx1 = Math.ceil(b.maxX) + pad;
    const gy0 = Math.floor(b.minY) - pad;
    const gy1 = Math.ceil(b.maxY) + pad;
    const gz = Math.min(0, b.minZ) - 0.16;

    ctx.lineWidth = 1;
    for (let gx = gx0; gx <= gx1; gx++) {
      const a = this.projectPoint(gx, gy0, gz);
      const c = this.projectPoint(gx, gy1, gz);
      ctx.strokeStyle = (gx % 2 === 0) ? pal.gridMajor : pal.grid;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
    }
    for (let gy = gy0; gy <= gy1; gy++) {
      const a = this.projectPoint(gx0, gy, gz);
      const c = this.projectPoint(gx1, gy, gz);
      ctx.strokeStyle = (gy % 2 === 0) ? pal.gridMajor : pal.grid;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
    }
  };

  Renderer3D.prototype._getRoomFloorColors = function (room, pal) {
    const sel = room.id === this.selectedRoomId;
    const hov = room.id === this._hoverRoomId;
    const baseRgb = hexToRgb(room.color || "#38bdf8");

    if (this.xray === "thermal") {
      const ti = this._getRoomTempInfo(room);
      const tc = thermalColor(ti.current, sel ? 0.78 : 0.64);
      return {
        fill: tc.fill,
        stroke: sel ? pal.selectedStroke : tc.solid,
        lw: sel ? 2.4 : (hov ? 1.8 : 1.2)
      };
    }

    if (this.xray === "acoustic") {
      const acoustics = (this.project && this.project.acoustics) || [];
      let coupled = false;
      for (let i = 0; i < acoustics.length; i++) {
        if (acoustics[i].from === room.id || acoustics[i].to === room.id) {
          coupled = true;
          break;
        }
      }
      if (coupled) {
        return {
          fill: sel ? "rgba(192, 132, 252, 0.42)" : "rgba(168, 85, 247, 0.24)",
          stroke: sel ? pal.selectedStroke : "rgba(192, 132, 252, 0.75)",
          lw: sel ? 2.4 : 1.4
        };
      }
      return {
        fill: this.theme === "blueprint" ? "rgba(15, 45, 84, 0.52)" : "rgba(22, 32, 48, 0.65)",
        stroke: sel ? pal.selectedStroke : pal.slabStroke,
        lw: sel ? 2.2 : 1.1
      };
    }

    if (this.xray === "fleet") {
      const devices = (this.project && this.project.devices) || [];
      let hasDevice = false;
      for (let i = 0; i < devices.length; i++) {
        if (devices[i].room === room.id) { hasDevice = true; break; }
      }
      return {
        fill: hasDevice
          ? (sel ? "rgba(52, 211, 153, 0.34)" : "rgba(16, 185, 129, 0.19)")
          : (this.theme === "blueprint" ? "rgba(12, 39, 74, 0.56)" : "rgba(20, 30, 46, 0.68)"),
        stroke: sel ? pal.selectedStroke : (hasDevice ? "rgba(52, 211, 153, 0.68)" : pal.slabStroke),
        lw: sel ? 2.4 : 1.2
      };
    }

    // Architecture mode
    if (this.theme === "blueprint") {
      const fillA = sel ? 0.34 : (hov ? 0.24 : 0.16);
      return {
        fill: rgba(baseRgb, fillA),
        stroke: sel ? pal.selectedStroke : "rgba(186, 230, 253, 0.85)",
        lw: sel ? 2.6 : (hov ? 1.9 : 1.3)
      };
    }

    const lightOn = this._isRoomLightOn(room);
    const fillAlpha = sel ? 0.42 : (lightOn ? 0.30 : (hov ? 0.24 : 0.18));
    return {
      fill: rgba(baseRgb, fillAlpha),
      stroke: sel ? pal.selectedStroke : (lightOn ? rgba(baseRgb, 0.85) : pal.slabStroke),
      lw: sel ? 2.6 : (hov ? 1.8 : 1.25)
    };
  };

  Renderer3D.prototype._drawRoomSlabAndGlow = function (room, pal) {
    const poly = room.poly;
    if (!Array.isArray(poly) || poly.length < 3) return;
    const ctx = this.ctx;
    const zTop = Number(room.floor_z) || 0;
    const slabThickness = 0.15;
    const zBot = zTop - slabThickness;

    const topPts = poly.map(function (pt) { return this.projectPoint(pt[0], pt[1], zTop); }, this);
    const botPts = poly.map(function (pt) { return this.projectPoint(pt[0], pt[1], zBot); }, this);

    // Draw extruded architectural floor slab sides (back-to-front)
    const sides = [];
    for (let i = 0; i < poly.length; i++) {
      const j = (i + 1) % poly.length;
      const mx = (poly[i][0] + poly[j][0]) * 0.5;
      const my = (poly[i][1] + poly[j][1]) * 0.5;
      sides.push({
        quad: [botPts[i], botPts[j], topPts[j], topPts[i]],
        depth: this.projectPoint(mx, my, zTop - slabThickness * 0.5).depth
      });
    }
    sides.sort(function (a, b) { return a.depth - b.depth; });
    for (let i = 0; i < sides.length; i++) {
      this._drawPoly(sides[i].quad, pal.slabSide, pal.slabStroke, 0.8);
    }

    // Main room floor polygon
    const colors = this._getRoomFloorColors(room, pal);
    this._drawPoly(topPts, colors.fill, colors.stroke, colors.lw);

    // Warm glowing radial light pool when room light is ON (Architecture & Fleet modes)
    if ((this.xray === "architecture" || this.xray === "fleet") && this._isRoomLightOn(room)) {
      const bright = this._getRoomBrightness(room);
      const c2d = centroid2D(poly);
      const cp = this.projectPoint(c2d[0], c2d[1], zTop);
      // Estimate screen radius from polygon extents
      let maxR = 26;
      for (let i = 0; i < topPts.length; i++) {
        const d = Math.hypot(topPts[i].x - cp.x, topPts[i].y - cp.y);
        if (d > maxR) maxR = d;
      }
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(topPts[0].x, topPts[0].y);
      for (let i = 1; i < topPts.length; i++) ctx.lineTo(topPts[i].x, topPts[i].y);
      ctx.closePath();
      ctx.clip();

      const glow = ctx.createRadialGradient(cp.x, cp.y, 4, cp.x, cp.y, maxR * 0.92);
      const pulse = 0.94 + Math.sin(this._phase * 1.1) * 0.06;
      if (this.theme === "blueprint") {
        glow.addColorStop(0, "rgba(253, 224, 71, " + (0.42 * bright * pulse).toFixed(3) + ")");
        glow.addColorStop(0.55, "rgba(251, 191, 36, " + (0.16 * bright).toFixed(3) + ")");
        glow.addColorStop(1, "rgba(251, 191, 36, 0)");
      } else {
        glow.addColorStop(0, "rgba(254, 240, 138, " + (0.46 * bright * pulse).toFixed(3) + ")");
        glow.addColorStop(0.5, "rgba(251, 191, 36, " + (0.20 * bright).toFixed(3) + ")");
        glow.addColorStop(1, "rgba(251, 191, 36, 0)");
      }
      ctx.fillStyle = glow;
      ctx.fillRect(cp.x - maxR, cp.y - maxR, maxR * 2, maxR * 2);
      ctx.restore();

      // Re-stroke room edge crisply over glow
      this._drawPoly(topPts, null, colors.stroke, colors.lw);
    }

    // Store hit polygon for room click detection
    this._hitPolys.push({ id: room.id, pts: topPts });
  };

  Renderer3D.prototype._buildWallSegments = function (rooms, pal) {
    const segments = [];
    // Wall cutaway height adapts smoothly to camera pitch (short in top view, taller in front/cutaway)
    const pitchRatio = clamp((this.pitch - 0.12) / 1.15, 0.10, 0.62);

    for (let rIdx = 0; rIdx < rooms.length; rIdx++) {
      const room = rooms[rIdx];
      const poly = room.poly;
      if (!Array.isArray(poly) || poly.length < 3) continue;
      const z0 = Number(room.floor_z) || 0;
      const wallH = (Number(room.wall_h) || 2.6) * pitchRatio;
      const z1 = z0 + wallH;
      const band = Math.floor((z0 + 1.2) / 2.4);

      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const mx = (a[0] + b[0]) * 0.5;
        const my = (a[1] + b[1]) * 0.5;
        const pMid = this.projectPoint(mx, my, z0 + wallH * 0.5);
        // Slightly lower opacity on front-most walls so interiors always stay readable
        const frontFade = pMid.depth > 1.2 ? 0.58 : 0.88;
        segments.push({
          type: "wall",
          band: band,
          depth: pMid.depth - 0.05,
          a: a,
          b: b,
          z0: z0,
          z1: z1,
          alpha: frontFade * (this.xray === "architecture" ? 0.92 : 0.62),
          fill: (i % 2 === 0) ? pal.wallSideA : pal.wallSideB,
          stroke: pal.wallStroke
        });
      }
    }
    return segments;
  };

  Renderer3D.prototype._drawWallSegment = function (seg) {
    const ctx = this.ctx;
    const a0 = this.projectPoint(seg.a[0], seg.a[1], seg.z0);
    const b0 = this.projectPoint(seg.b[0], seg.b[1], seg.z0);
    const b1 = this.projectPoint(seg.b[0], seg.b[1], seg.z1);
    const a1 = this.projectPoint(seg.a[0], seg.a[1], seg.z1);

    ctx.save();
    ctx.globalAlpha = seg.alpha;
    this._drawPoly([a0, b0, b1, a1], seg.fill, seg.stroke, 0.85);
    // Crisp top coping line
    ctx.beginPath();
    ctx.moveTo(a1.x, a1.y);
    ctx.lineTo(b1.x, b1.y);
    ctx.strokeStyle = seg.stroke;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();
  };

  Renderer3D.prototype._drawProp = function (prop, pal) {
    const kind = prop.kind || "furniture";
    const x = Number(prop.x) || 0;
    const y = Number(prop.y) || 0;
    const z = Number(prop.z) || 0;
    const w = Number(prop.w) || 0.6;
    const d = Number(prop.d) || 0.6;
    let h = Number(prop.h) || 0.6;

    // Scale tall windows/doors slightly to match cutaway walls
    const pitchRatio = clamp((this.pitch - 0.12) / 1.15, 0.18, 0.68);
    if (kind === "window" || kind === "door") {
      h = Math.min(h, h * Math.max(0.58, pitchRatio + 0.18));
    }

    let rgb = hexToRgb(prop.color || "#64748b");
    let alpha = this.xray === "architecture" ? 0.95 : 0.45;
    let stroke = this.theme === "blueprint" ? "rgba(186,230,253,0.75)" : "rgba(15,23,42,0.55)";
    let lw = 0.9;

    if (kind === "stair") {
      rgb = hexToRgb(prop.color || "#a78bfa");
      alpha = this.xray === "architecture" ? 0.96 : 0.72;
      stroke = this.theme === "blueprint" ? "#bae6fd" : "rgba(221,214,254,0.75)";
      lw = 1.0;
    } else if (kind === "window") {
      rgb = [56, 189, 248];
      alpha = 0.62;
      stroke = "#7dd3fc";
      lw = 1.2;
    } else if (kind === "door") {
      const doorEnt = this._getEntity("binary_sensor.front_door");
      const isOpen = doorEnt && doorEnt.state === "on";
      rgb = isOpen ? [248, 113, 113] : hexToRgb(prop.color || "#f59e0b");
      alpha = 0.88;
      stroke = isOpen ? "#fca5a5" : "#fcd34d";
      lw = 1.3;
    } else if (this.theme === "blueprint") {
      rgb = [56, 189, 248];
      alpha = this.xray === "architecture" ? 0.34 : 0.20;
    }

    this._drawBoxPrism(x, y, z, w, d, h, rgb, alpha, stroke, lw);
  };

  /**
   * Draw animated mmWave radar cone (3D fan + ground projection + sweep line + target lock).
   */
  Renderer3D.prototype._drawRadarCone = function (dev, pal) {
    const ctx = this.ctx;
    const ent = this._getEntity(dev.entity);
    const active = !!(ent && ent.state === "on");
    const range = Number(dev.range_m) > 0 ? Number(dev.range_m) : 3.8;
    const fovRad = ((Number(dev.fov_deg) > 0 ? Number(dev.fov_deg) : 60) * Math.PI) / 180;
    const yawRad = ((Number(dev.yaw_deg) || 0) * Math.PI) / 180;
    const rx = Number(dev.x) || 0;
    const ry = Number(dev.y) || 0;
    const rz = dev.z != null ? Number(dev.z) : 1.4;
    const floorZ = rz > 2.2 ? 2.94 : 0.04;

    const steps = 16;
    const aStart = yawRad - fovRad * 0.5;
    const aEnd = yawRad + fovRad * 0.5;

    // 1. Subtle floor projection of the radar footprint
    const floorPts = [this.projectPoint(rx, ry, floorZ)];
    for (let i = 0; i <= steps; i++) {
      const a = lerp(aStart, aEnd, i / steps);
      floorPts.push(this.projectPoint(rx + Math.cos(a) * range, ry + Math.sin(a) * range, floorZ));
    }
    const pulse = 0.5 + 0.5 * Math.sin(this._phase * (active ? 4.2 : 1.6));
    const fillColor = active
      ? "rgba(249, 115, 22, " + (0.22 + pulse * 0.16).toFixed(3) + ")"
      : pal.radarIdleFill;
    const strokeColor = active ? pal.radarHotStroke : pal.radarIdleStroke;

    this._drawPoly(floorPts, fillColor, strokeColor, active ? 1.8 : 1.1);

    // 2. Elevated radar fan plane + range rings
    const midZ = Math.max(floorZ + 0.25, rz * 0.72);
    const origin = this.projectPoint(rx, ry, midZ);
    ctx.save();
    for (let rFrac = 0.33; rFrac <= 1.0; rFrac += 0.33) {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const a = lerp(aStart, aEnd, i / steps);
        const pt = this.projectPoint(rx + Math.cos(a) * range * rFrac, ry + Math.sin(a) * range * rFrac, floorZ);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.strokeStyle = active ? "rgba(251, 146, 60, 0.55)" : "rgba(56, 189, 248, 0.32)";
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    // Animated radar sweep ray
    const sweepT = 0.5 + 0.5 * Math.sin(this._phase * (active ? 2.8 : 1.3));
    const sweepAngle = lerp(aStart, aEnd, sweepT);
    const sweepEnd = this.projectPoint(rx + Math.cos(sweepAngle) * range, ry + Math.sin(sweepAngle) * range, floorZ);
    const originFloor = this.projectPoint(rx, ry, floorZ);
    ctx.beginPath();
    ctx.moveTo(originFloor.x, originFloor.y);
    ctx.lineTo(sweepEnd.x, sweepEnd.y);
    ctx.strokeStyle = active ? "rgba(254, 215, 170, 0.88)" : "rgba(186, 230, 253, 0.58)";
    ctx.lineWidth = active ? 2.0 : 1.3;
    ctx.stroke();

    // Side rays from mounted radar sensor down to cone edges
    const leftEdge = this.projectPoint(rx + Math.cos(aStart) * range, ry + Math.sin(aStart) * range, floorZ);
    const rightEdge = this.projectPoint(rx + Math.cos(aEnd) * range, ry + Math.sin(aEnd) * range, floorZ);
    ctx.strokeStyle = active ? "rgba(248, 113, 113, 0.45)" : "rgba(56, 189, 248, 0.28)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    ctx.lineTo(leftEdge.x, leftEdge.y);
    ctx.moveTo(origin.x, origin.y);
    ctx.lineTo(rightEdge.x, rightEdge.y);
    ctx.stroke();
    ctx.restore();

    // Radar unit dot & status badge when active or in fleet mode
    ctx.save();
    ctx.fillStyle = active ? "#f97316" : "#38bdf8";
    ctx.beginPath();
    ctx.arc(origin.x, origin.y, active ? 5.2 : 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    if (active || this.xray === "fleet") {
      const distStr = ent && ent.distance_m != null ? (" · " + Number(ent.distance_m).toFixed(1) + "m") : "";
      const text = active ? ("mmWave LOCK" + distStr) : "mmWave Clear";
      // Place below radar emitter so it stays visually separated from the Person · Detected head badge
      this._drawBadge(origin.x, origin.y + 18, text, pal, active ? "#f97316" : "#38bdf8");
    }
    ctx.restore();
  };

  /**
   * Draw curved glowing dotted acoustic coupling arcs between connected rooms.
   */
  Renderer3D.prototype._drawAcousticCouplings = function (pal, visibleRoomMap) {
    const proj = this.project;
    if (!proj || !Array.isArray(proj.acoustics) || !proj.acoustics.length) return;
    const ctx = this.ctx;
    const roomMap = visibleRoomMap || {};
    if (!visibleRoomMap) {
      for (let i = 0; i < proj.rooms.length; i++) roomMap[proj.rooms[i].id] = proj.rooms[i];
    }

    for (let i = 0; i < proj.acoustics.length; i++) {
      const edge = proj.acoustics[i];
      const ra = roomMap[edge.from];
      const rb = roomMap[edge.to];
      if (!ra || !rb) continue;

      const ca = centroid2D(ra.poly);
      const cb = centroid2D(rb.poly);
      const za = (Number(ra.floor_z) || 0) + 0.8;
      const zb = (Number(rb.floor_z) || 0) + 0.8;

      const pa = this.projectPoint(ca[0], ca[1], za);
      const pb = this.projectPoint(cb[0], cb[1], zb);
      const midWorldZ = Math.max(za, zb) + 1.15;
      const pm = this.projectPoint((ca[0] + cb[0]) * 0.5, (ca[1] + cb[1]) * 0.5, midWorldZ);

      ctx.save();
      // Soft outer glow
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.quadraticCurveTo(pm.x, pm.y, pb.x, pb.y);
      ctx.strokeStyle = "rgba(192, 132, 252, 0.25)";
      ctx.lineWidth = 6;
      ctx.stroke();

      // Animated dashed signal arc
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.quadraticCurveTo(pm.x, pm.y, pb.x, pb.y);
      ctx.strokeStyle = pal.acousticStrong;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -this._phase * 18;
      ctx.stroke();
      ctx.setLineDash([]);

      // Endpoint nodes
      ctx.fillStyle = pal.acousticStrong;
      ctx.beginPath(); ctx.arc(pa.x, pa.y, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(pb.x, pb.y, 3.2, 0, Math.PI * 2); ctx.fill();

      // Label at apex
      if (edge.label) {
        const lx = 0.25 * pa.x + 0.5 * pm.x + 0.25 * pb.x;
        const ly = 0.25 * pa.y + 0.5 * pm.y + 0.25 * pb.y;
        this._drawBadge(lx, ly - 4, edge.label, pal, pal.acousticStrong);
      }
      ctx.restore();
    }
  };

  /**
   * Draw device markers (speakers with acoustic rings, lights, thermostats, door sensors, washers).
   */
  Renderer3D.prototype._drawDeviceMarkers = function (pal, devicesList) {
    const devices = devicesList || ((this.project && this.project.devices) || []);
    const ctx = this.ctx;

    for (let i = 0; i < devices.length; i++) {
      const dev = devices[i];
      if (dev.kind === "radar") continue; // already rendered with radar cone

      const ent = this._getEntity(dev.entity);
      const zFloor = (dev.z != null && dev.z > 2.2) ? 2.9 : 0.0;
      const dz = dev.z != null ? Number(dev.z) : 1.0;
      const p = this.projectPoint(dev.x, dev.y, dz * 0.72 + zFloor * 0.28);
      const pFloor = this.projectPoint(dev.x, dev.y, zFloor + 0.05);

      // Acoustic rings for speakers (always in acoustic/fleet, and when playing in architecture)
      if (dev.kind === "speaker") {
        const playing = !!(ent && ent.state === "playing");
        if (this.xray === "acoustic" || this.xray === "fleet" || playing) {
          const ringCount = playing ? 3 : 2;
          const speed = playing ? 1.45 : 0.65;
          for (let r = 0; r < ringCount; r++) {
            const prog = ((this._phase * speed + r / ringCount) % 1 + 1) % 1;
            const radius = Math.max(0.5, 6 + prog * (playing ? 32 : 20));
            ctx.save();
            ctx.beginPath();
            ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
            ctx.strokeStyle = playing
              ? "rgba(232, 121, 249, " + ((1 - prog) * 0.85).toFixed(3) + ")"
              : "rgba(192, 132, 252, " + ((1 - prog) * 0.55).toFixed(3) + ")";
            ctx.lineWidth = playing ? 2.0 : 1.3;
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          ctx.fillStyle = playing ? "#e879f9" : "#a855f7";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          if (this.xray === "acoustic" || this.xray === "fleet") {
            const lbl = playing ? ("♪ " + dev.label) : dev.label;
            this._drawBadge(p.x, p.y - 16, lbl, pal, playing ? "#e879f9" : "#c084fc");
          }
          ctx.restore();
        }
        continue;
      }

      // Door / contact sensor marker
      if (dev.kind === "sensor") {
        const open = !!(ent && ent.state === "on");
        if (this.xray === "fleet" || this.xray === "architecture" || open) {
          ctx.save();
          if (open) {
            const rPulse = Math.max(0.5, 7 + Math.sin(this._phase * 4) * 3.5);
            ctx.beginPath();
            ctx.arc(p.x, p.y, rPulse, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(248, 113, 113, 0.85)";
            ctx.lineWidth = 1.8;
            ctx.stroke();
          }
          ctx.fillStyle = open ? "#f87171" : "#34d399";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          if (open || this.xray === "fleet") {
            this._drawBadge(p.x, p.y - 16, open ? "DOOR OPEN" : dev.label, pal, open ? "#f87171" : "#34d399");
          }
          ctx.restore();
        }
        continue;
      }

      // Thermostats in thermal & fleet modes
      if (dev.kind === "thermostat") {
        if (this.xray === "thermal" || this.xray === "fleet") {
          const heating = !!(ent && (ent.hvac_action === "heating" || (ent.state === "heat" && ent.current_temp < ent.target_temp)));
          ctx.save();
          ctx.fillStyle = heating ? "#f87171" : "#60a5fa";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.1;
          ctx.stroke();
          if (this.xray === "fleet") {
            this._drawBadge(p.x, p.y - 15, dev.label, pal, heating ? "#f87171" : "#60a5fa");
          }
          ctx.restore();
        }
        continue;
      }

      // Lights in architecture & fleet modes
      if (dev.kind === "light") {
        const isOn = !!(ent && ent.state === "on");
        if (this.xray === "fleet" || (this.xray === "architecture" && isOn)) {
          ctx.save();
          if (isOn) {
            const halo = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 14);
            halo.addColorStop(0, "rgba(253, 224, 71, 0.85)");
            halo.addColorStop(1, "rgba(253, 224, 71, 0)");
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = isOn ? "#fde047" : "#64748b";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
          ctx.fill();
          if (this.xray === "fleet") {
            ctx.strokeStyle = "rgba(148,163,184,0.35)";
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(pFloor.x, pFloor.y); ctx.stroke();
            this._drawBadge(p.x, p.y - 14, dev.label, pal, isOn ? "#fde047" : "#94a3b8");
          }
          ctx.restore();
        }
        continue;
      }

      // Washer / appliance sensor in fleet mode
      if (dev.kind === "washer" && this.xray === "fleet") {
        ctx.save();
        ctx.fillStyle = "#34d399";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
        const watts = ent && ent.value != null ? (" " + ent.value + "W") : "";
        this._drawBadge(p.x, p.y - 15, dev.label + watts, pal, "#34d399");
        ctx.restore();
      }
    }
  };

  /**
   * Draw the visible glowing virtual person avatar marker.
   */
  Renderer3D.prototype._drawVirtualPerson = function (pal) {
    const person = this.state && this.state.person;
    if (!person || !person.active || !this._matchesFloorFilter(person.z)) {
      this._personScreen = null;
      return;
    }

    const ctx = this.ctx;
    const px = Number(person.x) || 0;
    const py = Number(person.y) || 0;
    const pz = Number(person.z) || 0;

    const base = this.projectPoint(px, py, pz + 0.04);
    const torso = this.projectPoint(px, py, pz + 0.95);
    const head = this.projectPoint(px, py, pz + 1.48);
    this._personScreen = { x: torso.x, y: torso.y };

    // Check if any radar currently detects the person
    let detected = false;
    const devices = (this.project && this.project.devices) || [];
    for (let i = 0; i < devices.length; i++) {
      if (devices[i].kind === "radar") {
        const ent = this._getEntity(devices[i].entity);
        if (ent && ent.state === "on") { detected = true; break; }
      }
    }

    const accent = detected ? "#fb923c" : "#22d3ee";
    const glowRgb = detected ? [251, 146, 60] : [34, 211, 238];

    ctx.save();
    // Pulsing floor ripple rings
    for (let r = 0; r < 2; r++) {
      const prog = (this._phase * 0.9 + r * 0.5) % 1;
      const radX = 8 + prog * 22;
      const radY = radX * Math.max(0.35, Math.cos(this.pitch));
      ctx.beginPath();
      ctx.ellipse(base.x, base.y, radX, radY, 0, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(glowRgb, (1 - prog) * 0.78);
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Solid ground disc
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, 7.5, Math.max(3, 7.5 * Math.cos(this.pitch)), 0, 0, Math.PI * 2);
    ctx.fillStyle = rgba(glowRgb, 0.35);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Stylized glowing avatar pillar + head orb
    const bodyGrad = ctx.createLinearGradient(base.x, base.y, head.x, head.y);
    bodyGrad.addColorStop(0, rgba(glowRgb, 0.35));
    bodyGrad.addColorStop(1, rgba(glowRgb, 0.95));
    ctx.strokeStyle = bodyGrad;
    ctx.lineWidth = 5.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - 2);
    ctx.lineTo(torso.x, torso.y);
    ctx.stroke();

    // Head glow
    const headGlow = ctx.createRadialGradient(head.x, head.y, 1, head.x, head.y, 13);
    headGlow.addColorStop(0, rgba(glowRgb, 0.85));
    headGlow.addColorStop(1, rgba(glowRgb, 0));
    ctx.fillStyle = headGlow;
    ctx.beginPath();
    ctx.arc(head.x, head.y, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(head.x, head.y, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    this._drawBadge(head.x, head.y - 16, detected ? "Person · Detected" : "Virtual Person", pal, accent);
    ctx.restore();
  };

  Renderer3D.prototype._drawBadge = function (cx, cy, text, pal, borderColor) {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = "600 10px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    const tw = ctx.measureText(text).width;
    const padX = 7;
    const bw = tw + padX * 2;
    const bh = 18;
    drawRoundedRect(ctx, cx - bw * 0.5, cy - bh * 0.5, bw, bh, 9);
    ctx.fillStyle = pal.pillBg;
    ctx.fill();
    ctx.strokeStyle = borderColor || pal.pillBorder;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = pal.labelText;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, cx, cy + 0.5);
    ctx.restore();
  };

  Renderer3D.prototype._drawRoomLabels = function (roomsSorted, pal) {
    const ctx = this.ctx;
    for (let i = 0; i < roomsSorted.length; i++) {
      const item = roomsSorted[i];
      const r = item.room;
      const sel = r.id === this.selectedRoomId;
      const zLbl = (Number(r.floor_z) || 0) + 0.22;
      const p = this.projectPoint(item.cx, item.cy, zLbl);

      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // Thermal mode floating °C badge
      if (this.xray === "thermal") {
        const ti = this._getRoomTempInfo(r);
        const tc = thermalColor(ti.current, 1);
        const badgeText = ti.current != null
          ? (ti.current.toFixed(1) + "°C" + (ti.heating ? " ▲" : ""))
          : "— °C";
        this._drawBadge(p.x, p.y - 10, badgeText, pal, tc.solid);

        ctx.font = sel ? "700 11px -apple-system, sans-serif" : "600 10px -apple-system, sans-serif";
        ctx.fillStyle = pal.labelText;
        ctx.fillText(r.name, p.x, p.y + 8);
        ctx.restore();
        continue;
      }

      // Architecture / Acoustic / Fleet labels
      ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
      ctx.shadowBlur = 4;
      ctx.font = sel ? "700 12px -apple-system, sans-serif" : "600 10.5px -apple-system, sans-serif";
      ctx.fillStyle = sel ? pal.selectedStroke : pal.labelText;
      ctx.fillText(r.name, p.x, p.y - 5);

      const area = F2T.computeArea ? F2T.computeArea(r.poly) : 0;
      let sub = area.toFixed(1) + " m²";
      if (Math.abs(Number(r.floor_z) || 0) > 0.05) {
        const fz = Number(r.floor_z);
        sub += " · " + (fz > 0 ? "+" : "") + fz.toFixed(1) + "m";
      }
      if (this.xray === "architecture" && this._isRoomLightOn(r)) {
        sub += " · 💡";
      }
      ctx.font = "500 9.5px -apple-system, sans-serif";
      ctx.fillStyle = pal.labelSub;
      ctx.fillText(sub, p.x, p.y + 8);
      ctx.restore();
    }
  };

  /**
   * Render a single complete frame.
   */
  Renderer3D.prototype.renderOnce = function () {
    const pal = THEMES[this.theme] || THEMES.dark;
    this._drawBackgroundAndGrid(pal);

    if (!this.project || !Array.isArray(this.project.rooms)) return;

    const allRooms = this.project.rooms;
    const roomFloorZMap = {};
    for (let i = 0; i < allRooms.length; i++) {
      roomFloorZMap[allRooms[i].id] = Number(allRooms[i].floor_z) || 0;
    }

    const rooms = allRooms.filter(function (r) {
      return this._matchesFloorFilter(r.floor_z);
    }, this);

    const visibleRoomMap = {};
    for (let i = 0; i < rooms.length; i++) {
      visibleRoomMap[rooms[i].id] = rooms[i];
    }

    const props = (this.project.props || []).filter(function (p) {
      return this._matchesFloorFilter(p.z);
    }, this);

    const devices = (this.project.devices || []).filter(function (d) {
      const devFloorZ = (d.room && roomFloorZMap[d.room] != null)
        ? roomFloorZMap[d.room]
        : ((Number(d.z) || 0) >= 2.6 ? 2.9 : 0);
      return this._matchesFloorFilter(devFloorZ);
    }, this);

    // Sort rooms by story band (lower stories first) then camera depth
    const roomsSorted = rooms.map(function (r) {
      const c = centroid2D(r.poly);
      const fz = Number(r.floor_z) || 0;
      const band = Math.floor((fz + 1.2) / 2.4);
      return {
        room: r,
        cx: c[0],
        cy: c[1],
        band: band,
        depth: this.projectPoint(c[0], c[1], fz).depth
      };
    }, this).sort(function (a, b) {
      if (a.band !== b.band) return a.band - b.band;
      return a.depth - b.depth;
    });

    // Collect distinct story bands so ground floor renders cleanly beneath upper stories
    const bandsMap = {};
    const bands = [];
    for (let i = 0; i < roomsSorted.length; i++) {
      const b = roomsSorted[i].band;
      if (!bandsMap[b]) {
        bandsMap[b] = true;
        bands.push(b);
      }
    }
    bands.sort(function (a, b) { return a - b; });

    const allWalls = this.showWalls ? this._buildWallSegments(rooms, pal) : [];
    const allProps = this.showFurniture ? props.map(function (p) {
      const mx = (Number(p.x) || 0) + (Number(p.w) || 0) * 0.5;
      const my = (Number(p.y) || 0) + (Number(p.d) || 0) * 0.5;
      const mz = (Number(p.z) || 0) + (Number(p.h) || 0) * 0.5;
      return {
        type: "prop",
        prop: p,
        band: Math.floor(((Number(p.z) || 0) + 1.2) / 2.4),
        depth: this.projectPoint(mx, my, mz).depth
      };
    }, this) : [];

    this._hitPolys = [];

    // Draw band by band (Story 0 -> Story 1 -> ...)
    for (let bi = 0; bi < bands.length; bi++) {
      const band = bands[bi];

      // 1. Floor slabs + glowing light pools in this story band
      for (let i = 0; i < roomsSorted.length; i++) {
        if (roomsSorted[i].band === band) {
          this._drawRoomSlabAndGlow(roomsSorted[i].room, pal);
        }
      }

      // 2. Radar cones belonging to this story band (underneath walls/props or nicely integrated)
      if (this.xray === "architecture" || this.xray === "fleet" || this.xray === "acoustic") {
        for (let i = 0; i < devices.length; i++) {
          const d = devices[i];
          if (d.kind === "radar") {
            const devBand = Math.floor((((d.z != null ? Number(d.z) : 1.4) - 1.0) + 1.2) / 2.4);
            if (devBand === band) {
              this._drawRadarCone(d, pal);
            }
          }
        }
      }

      // 3. Depth-sorted cutaway walls + 3D furniture/stairs/doors/windows for this band
      const bandItems = [];
      for (let i = 0; i < allWalls.length; i++) {
        if (allWalls[i].band === band) bandItems.push(allWalls[i]);
      }
      for (let i = 0; i < allProps.length; i++) {
        if (allProps[i].band === band) bandItems.push(allProps[i]);
      }
      bandItems.sort(function (a, b) { return a.depth - b.depth; });

      for (let i = 0; i < bandItems.length; i++) {
        if (bandItems[i].type === "wall") {
          this._drawWallSegment(bandItems[i]);
        } else {
          this._drawProp(bandItems[i].prop, pal);
        }
      }
    }

    // 4. Acoustic coupling arcs
    if (this.xray === "acoustic") {
      this._drawAcousticCouplings(pal, visibleRoomMap);
    }

    // 5. Device markers (speakers, lights, thermostats, door sensors, washers)
    this._drawDeviceMarkers(pal, devices);

    // 6. Virtual person beacon
    this._drawVirtualPerson(pal);

    // 7. Crisp floating room labels & thermal °C badges
    this._drawRoomLabels(roomsSorted, pal);
  };

  F2T.Renderer3D = Renderer3D;
})(window.F2T = window.F2T || {});
