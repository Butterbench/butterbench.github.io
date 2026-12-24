/* Floorplan2Twin V1 — 2D Metric Floorplan Studio Editor (window.F2T.Editor2D) */
(function (global) {
  'use strict';

  var F2T = (global.F2T = global.F2T || {});

  var ROOM_PALETTE = [
    '#38bdf8', '#818cf8', '#34d399', '#fbbf24',
    '#fb7185', '#22d3ee', '#a78bfa', '#f97316'
  ];

  function deepClone(obj) {
    if (F2T.cloneProject && obj && obj.rooms) {
      return F2T.cloneProject(obj);
    }
    return JSON.parse(JSON.stringify(obj));
  }

  function polyArea(poly) {
    if (typeof F2T.computeArea === 'function') {
      return F2T.computeArea(poly);
    }
    if (!poly || poly.length < 3) return 0;
    var sum = 0;
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i];
      var b = poly[(i + 1) % poly.length];
      sum += a[0] * b[1] - b[0] * a[1];
    }
    return Math.abs(sum) * 0.5;
  }

  function polyCentroid(poly) {
    if (!poly || !poly.length) return [0, 0];
    var sx = 0, sy = 0;
    for (var i = 0; i < poly.length; i++) {
      sx += poly[i][0];
      sy += poly[i][1];
    }
    return [sx / poly.length, sy / poly.length];
  }

  function pointInPoly(px, py, poly) {
    if (!poly || poly.length < 3) return false;
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1];
      var xj = poly[j][0], yj = poly[j][1];
      var intersect = ((yi > py) !== (yj > py)) &&
        (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function snap(val, bypass) {
    if (bypass) return Math.round(val * 100) / 100;
    return Math.round(val * 10) / 10;
  }

  function uid(prefix) {
    return prefix + '_' + Math.random().toString(36).slice(2, 7);
  }

  function hexToRgba(hex, alpha) {
    if (!hex || typeof hex !== 'string') return 'rgba(56, 189, 248, ' + alpha + ')';
    var h = hex.replace('#', '');
    if (h.length === 3) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }
    var n = parseInt(h, 16);
    if (isNaN(n)) return 'rgba(56, 189, 248, ' + alpha + ')';
    var r = (n >> 16) & 255;
    var g = (n >> 8) & 255;
    var b = n & 255;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function angleDiffDeg(a, b) {
    var d = ((a - b + 540) % 360) - 180;
    return d;
  }

  function isPointInRadar(dev, px, py) {
    var dx = px - dev.x;
    var dy = py - dev.y;
    var dist = Math.hypot(dx, dy);
    var range = Number(dev.range_m) || 4.5;
    if (dist > range) return false;
    var fov = Number(dev.fov_deg) || 110;
    if (fov >= 359) return true;
    var ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    var yaw = Number(dev.yaw_deg) || 0;
    return Math.abs(angleDiffDeg(ang, yaw)) <= fov * 0.5;
  }

  function extractPerson(state) {
    if (!state) return null;
    if (state.person && typeof state.person.x === 'number' && typeof state.person.y === 'number') {
      return { x: state.person.x, y: state.person.y };
    }
    if (state.personPos && typeof state.personPos.x === 'number') {
      return { x: state.personPos.x, y: state.personPos.y };
    }
    return null;
  }

  function isRoomLightOn(room, state) {
    if (!state || !room) return false;
    if (state.rooms && state.rooms[room.id]) {
      var rs = state.rooms[room.id];
      if (typeof rs.lightOn === 'boolean') return rs.lightOn;
      if (typeof rs.light === 'boolean') return rs.light;
      if (rs.light && typeof rs.light.on === 'boolean') return rs.light.on;
    }
    if (state.lights && typeof state.lights[room.id] === 'boolean') {
      return state.lights[room.id];
    }
    var ent = room.entities && room.entities.light;
    if (ent && state.entities && state.entities[ent]) {
      return state.entities[ent].state === 'on';
    }
    return false;
  }

  function getRoomTemp(room, state) {
    if (!state || !room) return null;
    if (state.rooms && state.rooms[room.id] && typeof state.rooms[room.id].temp === 'number') {
      return state.rooms[room.id].temp;
    }
    if (state.rooms && state.rooms[room.id] && typeof state.rooms[room.id].temperature === 'number') {
      return state.rooms[room.id].temperature;
    }
    if (state.entities && room.entities) {
      var tId = room.entities.temp;
      if (tId && state.entities[tId]) {
        var te = state.entities[tId];
        if (typeof te.value === 'number') return te.value;
        var pv = parseFloat(te.state);
        if (!isNaN(pv)) return pv;
      }
      var cId = room.entities.climate;
      if (cId && state.entities[cId] && typeof state.entities[cId].current_temp === 'number') {
        return state.entities[cId].current_temp;
      }
    }
    return null;
  }

  function Editor2D(canvas, options) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.opts = options || {};

    this.project = null;
    this.state = null;
    this.theme = 'dark';
    this.xray = 'architecture';
    this.tool = 'select'; // select | room | radar | speaker | furniture | calibrate
    this.selected = null; // { type: 'room'|'device'|'prop', id }

    // Camera (world meters -> screen CSS pixels)
    this.scale = 48;
    this.offsetX = 120;
    this.offsetY = 120;
    this.dpr = window.devicePixelRatio || 1;
    this.width = 600;
    this.height = 500;

    // Virtual person position (in meters)
    this.person = { x: 2.5, y: 2.5 };
    this.hasMovedPerson = false;

    // Underlay floorplan image
    this.underlay = null; // { img, x, y, metersPerPx, opacity }
    this.underlayOpacity = 0.45;

    // Active interactions
    this.draftPoly = [];
    this.hoverWorld = null;
    this.calibPoints = [];
    this.drag = null; // { kind, ... }
    this.spaceDown = false;
    this.pulsePhase = 0;

    // Undo history (up to 30 snapshots)
    this.undoStack = [];
    this.maxUndo = 30;

    this._bindEvents();
    this.resize();
    this._startPulseLoop();
  }

  Editor2D.prototype._bindEvents = function () {
    var self = this;
    var c = this.canvas;

    this._onPointerDown = function (e) { self._handlePointerDown(e); };
    this._onPointerMove = function (e) { self._handlePointerMove(e); };
    this._onPointerUp = function (e) { self._handlePointerUp(e); };
    this._onDblClick = function (e) { self._handleDblClick(e); };
    this._onWheel = function (e) { self._handleWheel(e); };
    this._onKeyDown = function (e) { self._handleKeyDown(e); };
    this._onKeyUp = function (e) { self._handleKeyUp(e); };
    this._onContextMenu = function (e) { e.preventDefault(); };

    // Without this a tablet turns a one-finger drag into scrolling and cancels it
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointercancel', this._onPointerUp);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    c.addEventListener('dblclick', this._onDblClick);
    c.addEventListener('wheel', this._onWheel, { passive: false });
    c.addEventListener('contextmenu', this._onContextMenu);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  };

  Editor2D.prototype.destroy = function () {
    if (this._raf) cancelAnimationFrame(this._raf);
    var c = this.canvas;
    c.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    c.removeEventListener('dblclick', this._onDblClick);
    c.removeEventListener('wheel', this._onWheel);
    c.removeEventListener('contextmenu', this._onContextMenu);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
  };

  Editor2D.prototype._startPulseLoop = function () {
    var self = this;
    function tick(ts) {
      self.pulsePhase = (ts || 0) * 0.004;
      if (self.project && self.width > 0 && self.height > 0) {
        self.render();
      }
      self._raf = requestAnimationFrame(tick);
    }
    this._raf = requestAnimationFrame(tick);
  };

  Editor2D.prototype.resize = function () {
    var rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.dpr = window.devicePixelRatio || 1;
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    this.render();
  };

  Editor2D.prototype.setProject = function (proj, opts) {
    opts = opts || {};
    this.project = proj;
    if (opts.resetHistory) {
      this.undoStack = [];
      this._notifyUndo();
    }
    this.draftPoly = [];
    this.calibPoints = [];
    if (opts.fit) {
      this.fitToProject();
    }
    this.render();
  };

  Editor2D.prototype.setState = function (state) {
    this.state = state;
    var p = extractPerson(state);
    this.personHidden = !!(state && state.person && state.person.active === false);
    if (p && (!this.drag || this.drag.kind !== 'person')) {
      this.person = { x: p.x, y: p.y };
    }
    this.render();
  };

  Editor2D.prototype.setPersonPosition = function (x, y) {
    this.person = { x: x, y: y };
    this.render();
  };

  Editor2D.prototype.setTheme = function (theme) {
    this.theme = theme === 'blueprint' ? 'blueprint' : 'dark';
    this.render();
  };

  Editor2D.prototype.setXRay = function (mode) {
    this.xray = mode || 'architecture';
    this.render();
  };

  Editor2D.prototype.setSelected = function (sel) {
    this.selected = sel || null;
    this.render();
  };

  Editor2D.prototype.setTool = function (tool) {
    this.tool = tool || 'select';
    this.draftPoly = [];
    this.calibPoints = [];
    this.canvas.style.cursor = this.tool === 'select' ? 'default' : 'crosshair';
    if (typeof this.opts.onToolChange === 'function') {
      this.opts.onToolChange(this.tool);
    }
    this.render();
  };

  Editor2D.prototype.pushUndo = function () {
    if (!this.project) return;
    this.undoStack.push(deepClone(this.project));
    if (this.undoStack.length > this.maxUndo) {
      this.undoStack.shift();
    }
    this._notifyUndo();
  };

  Editor2D.prototype.canUndo = function () {
    return this.undoStack.length > 0;
  };

  Editor2D.prototype.undo = function () {
    if (!this.undoStack.length) return false;
    var prev = this.undoStack.pop();
    this.project = prev;
    this.draftPoly = [];
    this.selected = null;
    this._notifyUndo();
    if (typeof this.opts.onSelect === 'function') this.opts.onSelect(null);
    if (typeof this.opts.onChange === 'function') this.opts.onChange(this.project);
    this.render();
    return true;
  };

  Editor2D.prototype._notifyUndo = function () {
    if (typeof this.opts.onUndoState === 'function') {
      this.opts.onUndoState(this.undoStack.length > 0, this.undoStack.length);
    }
  };

  Editor2D.prototype.setUnderlay = function (dataUrl) {
    var self = this;
    var img = new Image();
    img.onload = function () {
      var bounds = self._getProjectBounds();
      var spanW = Math.max(8, bounds.maxX - bounds.minX);
      var metersPerPx = spanW / Math.max(1, img.width);
      var cx = (bounds.minX + bounds.maxX) * 0.5;
      var cy = (bounds.minY + bounds.maxY) * 0.5;
      self.underlay = {
        img: img,
        cx: cx,
        cy: cy,
        metersPerPx: metersPerPx
      };
      self.render();
    };
    img.src = dataUrl;
  };

  Editor2D.prototype.setUnderlayOpacity = function (val) {
    this.underlayOpacity = Math.max(0.05, Math.min(1, Number(val) || 0.45));
    this.render();
  };

  Editor2D.prototype.clearUnderlay = function () {
    this.underlay = null;
    this.render();
  };

  Editor2D.prototype._getProjectBounds = function () {
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    var rooms = (this.project && this.project.rooms) || [];
    for (var i = 0; i < rooms.length; i++) {
      var poly = rooms[i].poly || [];
      for (var j = 0; j < poly.length; j++) {
        if (poly[j][0] < minX) minX = poly[j][0];
        if (poly[j][1] < minY) minY = poly[j][1];
        if (poly[j][0] > maxX) maxX = poly[j][0];
        if (poly[j][1] > maxY) maxY = poly[j][1];
      }
    }
    if (!isFinite(minX)) {
      return { minX: 0, minY: 0, maxX: 10, maxY: 8 };
    }
    return { minX: minX, minY: minY, maxX: maxX, maxY: maxY };
  };

  Editor2D.prototype.fitToProject = function () {
    var b = this._getProjectBounds();
    var w = Math.max(2, b.maxX - b.minX);
    var h = Math.max(2, b.maxY - b.minY);
    var padX = 80;
    var padY = 100;
    var availW = Math.max(160, this.width - padX * 2);
    var availH = Math.max(160, this.height - padY * 2);
    this.scale = Math.max(16, Math.min(120, Math.min(availW / w, availH / h)));
    var cx = (b.minX + b.maxX) * 0.5;
    var cy = (b.minY + b.maxY) * 0.5;
    this.offsetX = this.width * 0.5 - cx * this.scale;
    this.offsetY = this.height * 0.5 - cy * this.scale;
    this.render();
  };

  Editor2D.prototype.zoomIn = function () {
    this._zoomAt(this.width * 0.5, this.height * 0.5, 1.2);
  };

  Editor2D.prototype.zoomOut = function () {
    this._zoomAt(this.width * 0.5, this.height * 0.5, 1 / 1.2);
  };

  Editor2D.prototype._zoomAt = function (sx, sy, factor) {
    var wBefore = this.screenToWorld(sx, sy);
    this.scale = Math.max(14, Math.min(200, this.scale * factor));
    this.offsetX = sx - wBefore.x * this.scale;
    this.offsetY = sy - wBefore.y * this.scale;
    this.render();
  };

  Editor2D.prototype.worldToScreen = function (wx, wy) {
    return {
      x: this.offsetX + wx * this.scale,
      y: this.offsetY + wy * this.scale
    };
  };

  Editor2D.prototype.screenToWorld = function (sx, sy) {
    return {
      x: (sx - this.offsetX) / this.scale,
      y: (sy - this.offsetY) / this.scale
    };
  };

  Editor2D.prototype._getCanvasPos = function (e) {
    var r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  Editor2D.prototype._findRoomAt = function (wx, wy) {
    var rooms = (this.project && this.project.rooms) || [];
    for (var i = rooms.length - 1; i >= 0; i--) {
      if (pointInPoly(wx, wy, rooms[i].poly)) return rooms[i];
    }
    return null;
  };

  Editor2D.prototype._hitTest = function (sx, sy) {
    var w = this.screenToWorld(sx, sy);

    // 1. Virtual person handle (highest priority in select mode!)
    var ps = this.worldToScreen(this.person.x, this.person.y);
    if (!this.personHidden && Math.hypot(sx - ps.x, sy - ps.y) <= 18) {
      return { kind: 'person' };
    }

    if (!this.project) return null;

    // 2. Selected room vertices or radar yaw handle
    if (this.selected && this.selected.type === 'room') {
      var selRoom = (this.project.rooms || []).find(function (r) { return r.id === this.selected.id; }, this);
      if (selRoom && selRoom.poly) {
        for (var vi = 0; vi < selRoom.poly.length; vi++) {
          var vs = this.worldToScreen(selRoom.poly[vi][0], selRoom.poly[vi][1]);
          if (Math.hypot(sx - vs.x, sy - vs.y) <= 10) {
            return { kind: 'vertex', room: selRoom, index: vi };
          }
        }
      }
    }

    if (this.selected && this.selected.type === 'device') {
      var selDev = (this.project.devices || []).find(function (d) { return d.id === this.selected.id; }, this);
      if (selDev && selDev.kind === 'radar') {
        var rad = ((Number(selDev.yaw_deg) || 0) * Math.PI) / 180;
        var handleDist = Math.min(Number(selDev.range_m) || 4, 2.2);
        var hs = this.worldToScreen(selDev.x + Math.cos(rad) * handleDist, selDev.y + Math.sin(rad) * handleDist);
        if (Math.hypot(sx - hs.x, sy - hs.y) <= 12) {
          return { kind: 'radar-yaw', device: selDev };
        }
      }
    }

    // 3. Devices
    var devs = this.project.devices || [];
    for (var di = devs.length - 1; di >= 0; di--) {
      var ds = this.worldToScreen(devs[di].x, devs[di].y);
      if (Math.hypot(sx - ds.x, sy - ds.y) <= 13) {
        return { kind: 'device', item: devs[di] };
      }
    }

    // 4. Props
    var props = this.project.props || [];
    for (var pi = props.length - 1; pi >= 0; pi--) {
      var pr = props[pi];
      // x, y is the corner of a prop, as in the 3D renderer and the blueprints
      if (w.x >= pr.x && w.x <= pr.x + (Number(pr.w) || 1) && w.y >= pr.y && w.y <= pr.y + (Number(pr.d) || 0.8)) {
        return { kind: 'prop', item: pr };
      }
    }

    // 5. Rooms
    var room = this._findRoomAt(w.x, w.y);
    if (room) {
      return { kind: 'room', item: room };
    }

    return null;
  };

  Editor2D.prototype._handlePointerDown = function (e) {
    if (!this.project) return;
    var pos = this._getCanvasPos(e);
    var w = this.screenToWorld(pos.x, pos.y);
    var sx = snap(w.x, e.altKey);
    var sy = snap(w.y, e.altKey);

    // Middle mouse or Space+click pans
    if (e.button === 1 || this.spaceDown) {
      this.drag = {
        kind: 'pan',
        startX: pos.x,
        startY: pos.y,
        origOffX: this.offsetX,
        origOffY: this.offsetY
      };
      this.canvas.style.cursor = 'grabbing';
      return;
    }

    if (e.button !== 0) return;

    if (this.tool === 'room') {
      // Close polygon if clicking near first point
      if (this.draftPoly.length >= 3) {
        var firstScr = this.worldToScreen(this.draftPoly[0][0], this.draftPoly[0][1]);
        if (Math.hypot(pos.x - firstScr.x, pos.y - firstScr.y) <= 14) {
          this._finishDraftRoom();
          return;
        }
      }
      this.draftPoly.push([sx, sy]);
      this.render();
      return;
    }

    if (this.tool === 'radar') {
      this.pushUndo();
      var room = this._findRoomAt(sx, sy);
      var dev = {
        id: uid('radar'),
        kind: 'radar',
        label: 'mmWave Radar ' + ((this.project.devices || []).filter(function (d) { return d.kind === 'radar'; }).length + 1),
        room: room ? room.id : '',
        x: sx,
        y: sy,
        z: (room ? Number(room.floor_z) || 0 : 0) + 2.1,
        yaw_deg: 0,
        range_m: 4.8,
        fov_deg: 110,
        entity: 'binary_sensor.mmwave_' + ((this.project.devices || []).length + 1)
      };
      this.project.devices = this.project.devices || [];
      this.project.devices.push(dev);
      this.selected = { type: 'device', id: dev.id };
      this.drag = { kind: 'radar-yaw', device: dev, pushed: true };
      this._emitSelect();
      this._emitChange();
      return;
    }

    if (this.tool === 'speaker') {
      this.pushUndo();
      var sRoom = this._findRoomAt(sx, sy);
      var spk = {
        id: uid('spk'),
        kind: 'speaker',
        label: 'Speaker ' + ((this.project.devices || []).filter(function (d) { return d.kind === 'speaker'; }).length + 1),
        room: sRoom ? sRoom.id : '',
        x: sx,
        y: sy,
        z: (sRoom ? Number(sRoom.floor_z) || 0 : 0) + 1.0,
        yaw_deg: 0,
        range_m: 0,
        fov_deg: 0,
        entity: 'media_player.speaker_' + ((this.project.devices || []).length + 1)
      };
      this.project.devices = this.project.devices || [];
      this.project.devices.push(spk);
      this.selected = { type: 'device', id: spk.id };
      this._emitSelect();
      this._emitChange();
      this.setTool('select');
      return;
    }

    if (this.tool === 'furniture') {
      this.pushUndo();
      var fRoom = this._findRoomAt(sx, sy);
      var prop = {
        id: uid('prop'),
        kind: 'furniture',
        label: 'Furniture ' + ((this.project.props || []).length + 1),
        x: snap(w.x - 0.8, e.altKey),
        y: snap(w.y - 0.45, e.altKey),
        z: fRoom ? Number(fRoom.floor_z) || 0 : 0,
        w: 1.6,
        d: 0.9,
        h: 0.78,
        color: '#475569'
      };
      this.project.props = this.project.props || [];
      this.project.props.push(prop);
      this.selected = { type: 'prop', id: prop.id };
      this._emitSelect();
      this._emitChange();
      this.setTool('select');
      return;
    }

    if (this.tool === 'calibrate') {
      this.calibPoints.push({ x: w.x, y: w.y });
      if (this.calibPoints.length === 2) {
        var p1 = this.calibPoints[0];
        var p2 = this.calibPoints[1];
        var currentMeters = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        var self = this;
        var applyScale = function (realMeters) {
          var target = Number(realMeters);
          if (!target || target <= 0 || currentMeters < 0.01) return;
          var ratio = target / currentMeters;
          if (self.underlay) {
            self.underlay.metersPerPx *= ratio;
          } else if (self.project) {
            self.pushUndo();
            (self.project.rooms || []).forEach(function (r) {
              r.poly = (r.poly || []).map(function (pt) {
                return [Math.round(pt[0] * ratio * 100) / 100, Math.round(pt[1] * ratio * 100) / 100];
              });
            });
            (self.project.props || []).forEach(function (p) {
              p.x = Math.round(p.x * ratio * 100) / 100;
              p.y = Math.round(p.y * ratio * 100) / 100;
              p.w = Math.round(p.w * ratio * 100) / 100;
              p.d = Math.round(p.d * ratio * 100) / 100;
            });
            (self.project.devices || []).forEach(function (d) {
              d.x = Math.round(d.x * ratio * 100) / 100;
              d.y = Math.round(d.y * ratio * 100) / 100;
            });
            self._emitChange();
          }
          self.calibPoints = [];
          self.setTool('select');
          self.render();
        };
        if (typeof this.opts.onCalibrate === 'function') {
          this.opts.onCalibrate(currentMeters, applyScale, function () {
            self.calibPoints = [];
            self.render();
          });
        }
      }
      this.render();
      return;
    }

    // Select / Move Person mode
    var hit = this._hitTest(pos.x, pos.y);
    if (!hit) {
      this.selected = null;
      this._emitSelect();
      this.drag = {
        kind: 'pan',
        startX: pos.x,
        startY: pos.y,
        origOffX: this.offsetX,
        origOffY: this.offsetY
      };
      this.canvas.style.cursor = 'grabbing';
      this.render();
      return;
    }

    if (hit.kind === 'person') {
      this.hasMovedPerson = true;
      this.drag = { kind: 'person' };
      this.canvas.style.cursor = 'grabbing';
      return;
    }

    if (hit.kind === 'vertex') {
      this.pushUndo();
      this.drag = { kind: 'vertex', room: hit.room, index: hit.index };
      return;
    }

    if (hit.kind === 'radar-yaw') {
      this.pushUndo();
      this.drag = { kind: 'radar-yaw', device: hit.device };
      return;
    }

    if (hit.kind === 'device') {
      this.selected = { type: 'device', id: hit.item.id };
      this._emitSelect();
      this.drag = { kind: 'device', item: hit.item, moved: false };
      this.render();
      return;
    }

    if (hit.kind === 'prop') {
      this.selected = { type: 'prop', id: hit.item.id };
      this._emitSelect();
      this.drag = { kind: 'prop', item: hit.item, moved: false, grabX: w.x - hit.item.x, grabY: w.y - hit.item.y };
      this.render();
      return;
    }

    if (hit.kind === 'room') {
      this.selected = { type: 'room', id: hit.item.id };
      this._emitSelect();
      this.render();
    }
  };

  Editor2D.prototype._handlePointerMove = function (e) {
    var pos = this._getCanvasPos(e);
    var w = this.screenToWorld(pos.x, pos.y);
    this.hoverWorld = { x: snap(w.x, e.altKey), y: snap(w.y, e.altKey), rawX: w.x, rawY: w.y };

    if (!this.drag) {
      if (this.tool === 'select') {
        var hit = this._hitTest(pos.x, pos.y);
        if (hit && (hit.kind === 'person' || hit.kind === 'vertex' || hit.kind === 'radar-yaw' || hit.kind === 'device' || hit.kind === 'prop')) {
          this.canvas.style.cursor = 'grab';
        } else if (hit && hit.kind === 'room') {
          this.canvas.style.cursor = 'pointer';
        } else {
          this.canvas.style.cursor = this.spaceDown ? 'grab' : 'default';
        }
      }
      return;
    }

    if (this.drag.kind === 'pan') {
      this.offsetX = this.drag.origOffX + (pos.x - this.drag.startX);
      this.offsetY = this.drag.origOffY + (pos.y - this.drag.startY);
      this.render();
      return;
    }

    if (this.drag.kind === 'person') {
      var px = Math.round(w.x * 20) / 20;
      var py = Math.round(w.y * 20) / 20;
      this.person = { x: px, y: py };
      if (typeof this.opts.onPersonDrag === 'function') {
        this.opts.onPersonDrag(px, py);
      }
      this.render();
      return;
    }

    if (this.drag.kind === 'vertex') {
      this.drag.room.poly[this.drag.index] = [snap(w.x, e.altKey), snap(w.y, e.altKey)];
      this._emitChange();
      this.render();
      return;
    }

    if (this.drag.kind === 'radar-yaw') {
      var dev = this.drag.device;
      var deg = Math.round((Math.atan2(w.y - dev.y, w.x - dev.x) * 180) / Math.PI);
      if (deg < 0) deg += 360;
      dev.yaw_deg = deg;
      this._emitChange();
      this.render();
      return;
    }

    if (this.drag.kind === 'device') {
      if (!this.drag.moved) {
        this.pushUndo();
        this.drag.moved = true;
      }
      var nx = snap(w.x, e.altKey);
      var ny = snap(w.y, e.altKey);
      this.drag.item.x = nx;
      this.drag.item.y = ny;
      var rm = this._findRoomAt(nx, ny);
      if (rm) this.drag.item.room = rm.id;
      this._emitChange();
      this.render();
      return;
    }

    if (this.drag.kind === 'prop') {
      if (!this.drag.moved) {
        this.pushUndo();
        this.drag.moved = true;
      }
      this.drag.item.x = snap(w.x - this.drag.grabX, e.altKey);
      this.drag.item.y = snap(w.y - this.drag.grabY, e.altKey);
      this._emitChange();
      this.render();
    }
  };

  Editor2D.prototype._handlePointerUp = function () {
    if (!this.drag) return;
    var wasRadarPlace = this.drag.kind === 'radar-yaw' && this.drag.pushed;
    this.drag = null;
    this.canvas.style.cursor = this.tool === 'select' ? 'default' : 'crosshair';
    if (wasRadarPlace) {
      this.setTool('select');
    }
  };

  Editor2D.prototype._handleDblClick = function () {
    if (this.tool === 'room' && this.draftPoly.length >= 3) {
      // Remove duplicate last vertex added by second click of dblclick
      var n = this.draftPoly.length;
      if (n >= 4) {
        var last = this.draftPoly[n - 1];
        var prev = this.draftPoly[n - 2];
        if (Math.hypot(last[0] - prev[0], last[1] - prev[1]) < 0.05) {
          this.draftPoly.pop();
        }
      }
      this._finishDraftRoom();
    }
  };

  Editor2D.prototype._finishDraftRoom = function () {
    if (this.draftPoly.length < 3 || !this.project) return;
    this.pushUndo();
    var idx = (this.project.rooms || []).length;
    var room = {
      id: uid('room'),
      name: 'Room ' + (idx + 1),
      kind: 'living',
      floor_z: 0,
      wall_h: 2.7,
      color: ROOM_PALETTE[idx % ROOM_PALETTE.length],
      poly: this.draftPoly.slice(),
      entities: { light: '', climate: '', temp: '' }
    };
    this.project.rooms = this.project.rooms || [];
    this.project.rooms.push(room);
    this.draftPoly = [];
    this.selected = { type: 'room', id: room.id };
    this._emitSelect();
    this._emitChange();
    this.setTool('select');
  };

  Editor2D.prototype._handleWheel = function (e) {
    e.preventDefault();
    var pos = this._getCanvasPos(e);
    var factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    this._zoomAt(pos.x, pos.y, factor);
  };

  Editor2D.prototype._handleKeyDown = function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) {
      return;
    }
    if (e.code === 'Space') {
      this.spaceDown = true;
    }
    if (this.tool === 'room') {
      if (e.key === 'Enter' && this.draftPoly.length >= 3) {
        e.preventDefault();
        this._finishDraftRoom();
      } else if (e.key === 'Escape') {
        this.draftPoly = [];
        this.setTool('select');
      } else if (e.key === 'Backspace' && this.draftPoly.length) {
        e.preventDefault();
        this.draftPoly.pop();
        this.render();
      }
    } else if (this.tool === 'calibrate' && e.key === 'Escape') {
      this.calibPoints = [];
      this.setTool('select');
    }
  };

  Editor2D.prototype._handleKeyUp = function (e) {
    if (e.code === 'Space') {
      this.spaceDown = false;
    }
  };

  Editor2D.prototype._emitChange = function () {
    if (typeof this.opts.onChange === 'function') {
      this.opts.onChange(this.project);
    }
  };

  Editor2D.prototype._emitSelect = function () {
    if (typeof this.opts.onSelect === 'function') {
      this.opts.onSelect(this.selected);
    }
  };

  Editor2D.prototype.render = function () {
    var ctx = this.ctx;
    var w = this.width;
    var h = this.height;
    if (!w || !h) return;

    var isBp = this.theme === 'blueprint';
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Background
    ctx.fillStyle = isBp ? '#edf4fc' : '#080c14';
    ctx.fillRect(0, 0, w, h);

    // Metric grid
    this._drawGrid(ctx, w, h, isBp);

    // Floorplan image underlay
    if (this.underlay && this.underlay.img) {
      var u = this.underlay;
      var imgW = u.img.width * u.metersPerPx * this.scale;
      var imgH = u.img.height * u.metersPerPx * this.scale;
      var ctr = this.worldToScreen(u.cx, u.cy);
      ctx.save();
      ctx.globalAlpha = this.underlayOpacity;
      ctx.drawImage(u.img, ctr.x - imgW * 0.5, ctr.y - imgH * 0.5, imgW, imgH);
      ctx.restore();
    }

    if (this.project) {
      this._drawRooms(ctx, isBp);
      this._drawProps(ctx, isBp);
      if (this.xray === 'acoustic') {
        this._drawAcoustics(ctx, isBp);
      }
      this._drawDevices(ctx, isBp);
      if (!this.personHidden) this._drawPerson(ctx, isBp);
    }

    // Active polygon draft
    if (this.tool === 'room' && this.draftPoly.length > 0) {
      this._drawDraftPoly(ctx, isBp);
    }

    // Active calibration line
    if (this.tool === 'calibrate' && this.calibPoints.length > 0) {
      this._drawCalibration(ctx);
    }

    // Metric scale bar bottom-center-right
    this._drawScaleBar(ctx, w, h, isBp);

    ctx.restore();
  };

  Editor2D.prototype._drawGrid = function (ctx, w, h, isBp) {
    var minorStep = 0.5;
    var majorStep = 1.0;
    if (this.scale < 24) {
      minorStep = 1.0;
      majorStep = 5.0;
    }
    var topLeft = this.screenToWorld(0, 0);
    var botRight = this.screenToWorld(w, h);

    var startX = Math.floor(topLeft.x / minorStep) * minorStep;
    var endX = Math.ceil(botRight.x / minorStep) * minorStep;
    var startY = Math.floor(topLeft.y / minorStep) * minorStep;
    var endY = Math.ceil(botRight.y / minorStep) * minorStep;

    ctx.lineWidth = 1;
    for (var x = startX; x <= endX; x += minorStep) {
      var sx = Math.round(this.offsetX + x * this.scale) + 0.5;
      var isMajor = Math.abs(x / majorStep - Math.round(x / majorStep)) < 0.01;
      ctx.strokeStyle = isBp
        ? (isMajor ? 'rgba(29, 78, 216, 0.14)' : 'rgba(29, 78, 216, 0.055)')
        : (isMajor ? 'rgba(148, 163, 184, 0.11)' : 'rgba(148, 163, 184, 0.04)');
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
      ctx.stroke();
    }

    for (var y = startY; y <= endY; y += minorStep) {
      var sy = Math.round(this.offsetY + y * this.scale) + 0.5;
      var isMajorY = Math.abs(y / majorStep - Math.round(y / majorStep)) < 0.01;
      ctx.strokeStyle = isBp
        ? (isMajorY ? 'rgba(29, 78, 216, 0.14)' : 'rgba(29, 78, 216, 0.055)')
        : (isMajorY ? 'rgba(148, 163, 184, 0.11)' : 'rgba(148, 163, 184, 0.04)');
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
      ctx.stroke();
    }
  };

  Editor2D.prototype._drawRooms = function (ctx, isBp) {
    var rooms = this.project.rooms || [];
    for (var i = 0; i < rooms.length; i++) {
      var r = rooms[i];
      if (!r.poly || r.poly.length < 3) continue;
      var isSel = this.selected && this.selected.type === 'room' && this.selected.id === r.id;
      var lightOn = isRoomLightOn(r, this.state);
      var temp = getRoomTemp(r, this.state);

      ctx.beginPath();
      for (var j = 0; j < r.poly.length; j++) {
        var pt = this.worldToScreen(r.poly[j][0], r.poly[j][1]);
        if (j === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();

      // Fill color adapts to X-Ray mode & light state
      var fillColor;
      if (this.xray === 'thermal' && temp !== null) {
        var tNorm = Math.max(0, Math.min(1, (temp - 14) / 14));
        var cr = Math.round(30 + tNorm * 220);
        var cg = Math.round(130 + (1 - Math.abs(tNorm - 0.5) * 2) * 80);
        var cb = Math.round(230 - tNorm * 190);
        fillColor = 'rgba(' + cr + ',' + cg + ',' + cb + ',' + (isBp ? 0.28 : 0.32) + ')';
      } else if (lightOn) {
        fillColor = isBp ? 'rgba(245, 158, 11, 0.22)' : 'rgba(245, 158, 11, 0.20)';
      } else {
        fillColor = hexToRgba(r.color || '#38bdf8', isBp ? 0.13 : 0.14);
      }

      ctx.fillStyle = fillColor;
      ctx.fill();

      // Architectural walls
      ctx.lineWidth = isSel ? 2.8 : 2.0;
      ctx.strokeStyle = isSel
        ? (isBp ? '#0284c7' : '#38bdf8')
        : (lightOn ? '#f59e0b' : (isBp ? '#1e3a5f' : '#64748b'));
      ctx.stroke();

      // Room label + area + elevation badge (soft pill keeps text legible over props/radar)
      var c = polyCentroid(r.poly);
      var cs = this.worldToScreen(c[0], c[1]);
      var area = polyArea(r.poly);

      var rName = r.name || 'Room';
      var sub = area.toFixed(1) + ' m²';
      if (Number(r.floor_z)) {
        sub += ' • ' + (r.floor_z > 0 ? '+' : '') + Number(r.floor_z).toFixed(1) + 'm';
      }
      if (this.xray === 'thermal' && temp !== null) {
        sub = temp.toFixed(1) + '°C • ' + area.toFixed(1) + ' m²';
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 11.5px ui-sans-serif, system-ui, sans-serif';
      var wName = ctx.measureText(rName).width;
      ctx.font = '500 10px ui-monospace, SFMono-Regular, monospace';
      var wSub = ctx.measureText(sub).width;
      var pillW = Math.max(wName, wSub) + 12;
      var pillH = 28;
      ctx.save();
      ctx.fillStyle = isBp ? 'rgba(240, 249, 255, 0.82)' : 'rgba(9, 14, 26, 0.72)';
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(cs.x - pillW * 0.5, cs.y - pillH * 0.5, pillW, pillH, 6);
      } else {
        ctx.rect(cs.x - pillW * 0.5, cs.y - pillH * 0.5, pillW, pillH);
      }
      ctx.fill();
      ctx.restore();

      ctx.font = '600 11.5px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = isBp ? '#0d2142' : '#f1f5f9';
      ctx.fillText(rName, cs.x, cs.y - 5.5);

      ctx.font = '500 10px ui-monospace, SFMono-Regular, monospace';
      ctx.fillStyle = isBp ? '#3b537a' : '#94a3b8';
      ctx.fillText(sub, cs.x, cs.y + 7.5);

      // Selected vertex handles
      if (isSel) {
        for (var vi = 0; vi < r.poly.length; vi++) {
          var vs = this.worldToScreen(r.poly[vi][0], r.poly[vi][1]);
          ctx.beginPath();
          ctx.arc(vs.x, vs.y, 5, 0, Math.PI * 2);
          ctx.fillStyle = isBp ? '#ffffff' : '#0f172a';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#38bdf8';
          ctx.stroke();
        }
      }
    }
  };

  Editor2D.prototype._drawProps = function (ctx, isBp) {
    var props = this.project.props || [];
    for (var i = 0; i < props.length; i++) {
      var p = props[i];
      var isSel = this.selected && this.selected.type === 'prop' && this.selected.id === p.id;
      var pw = (Number(p.w) || 1) * this.scale;
      var pd = (Number(p.d) || 0.8) * this.scale;
      var sc = this.worldToScreen(p.x, p.y); // corner of the prop
      sc = { x: sc.x + pw * 0.5, y: sc.y + pd * 0.5 }; // drawn around its centre

      ctx.save();
      ctx.translate(sc.x, sc.y);
      ctx.fillStyle = hexToRgba(p.color || '#64748b', isBp ? 0.28 : 0.34);
      ctx.strokeStyle = isSel ? '#38bdf8' : (isBp ? 'rgba(15,37,68,0.55)' : 'rgba(148,163,184,0.55)');
      ctx.lineWidth = isSel ? 2.2 : 1.2;

      ctx.beginPath();
      ctx.rect(-pw * 0.5, -pd * 0.5, pw, pd);
      ctx.fill();
      ctx.stroke();

      if (p.kind === 'stair') {
        var steps = Math.max(3, Math.floor(Math.max(pw, pd) / 8));
        ctx.beginPath();
        for (var s = 1; s < steps; s++) {
          if (pw >= pd) {
            var sx = -pw * 0.5 + (pw * s) / steps;
            ctx.moveTo(sx, -pd * 0.5);
            ctx.lineTo(sx, pd * 0.5);
          } else {
            var sy = -pd * 0.5 + (pd * s) / steps;
            ctx.moveTo(-pw * 0.5, sy);
            ctx.lineTo(pw * 0.5, sy);
          }
        }
        ctx.stroke();
      }

      // Show prop label only when selected or when box is wide enough to fit cleanly without clutter
      if (p.label && (isSel || (pw >= 76 && pd >= 26))) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(-pw * 0.5 + 3, -pd * 0.5 + 2, Math.max(0, pw - 6), Math.max(0, pd - 4));
        if (!isSel) ctx.clip();
        ctx.fillStyle = isSel ? (isBp ? '#0369a1' : '#e0f2fe') : (isBp ? 'rgba(30,58,95,0.75)' : 'rgba(203,213,225,0.72)');
        ctx.font = '500 9px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.label, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }
  };

  Editor2D.prototype._drawAcoustics = function (ctx, isBp) {
    var acs = this.project.acoustics || [];
    var roomsById = {};
    (this.project.rooms || []).forEach(function (r) { roomsById[r.id] = r; });

    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = isBp ? 'rgba(124, 58, 237, 0.7)' : 'rgba(167, 139, 250, 0.78)';
    for (var i = 0; i < acs.length; i++) {
      var a = acs[i];
      var r1 = roomsById[a.from];
      var r2 = roomsById[a.to];
      if (!r1 || !r2) continue;
      var c1 = polyCentroid(r1.poly);
      var c2 = polyCentroid(r2.poly);
      var p1 = this.worldToScreen(c1[0], c1[1]);
      var p2 = this.worldToScreen(c2[0], c2[1]);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    ctx.restore();
  };

  Editor2D.prototype._drawDevices = function (ctx, isBp) {
    var devs = this.project.devices || [];
    for (var i = 0; i < devs.length; i++) {
      var d = devs[i];
      var isSel = this.selected && this.selected.type === 'device' && this.selected.id === d.id;
      var sc = this.worldToScreen(d.x, d.y);

      // Radar FOV cone
      if (d.kind === 'radar') {
        var triggered = isPointInRadar(d, this.person.x, this.person.y);
        var rangePx = (Number(d.range_m) || 4.5) * this.scale;
        var yawRad = ((Number(d.yaw_deg) || 0) * Math.PI) / 180;
        var halfFov = (((Number(d.fov_deg) || 110) * 0.5) * Math.PI) / 180;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sc.x, sc.y);
        ctx.arc(sc.x, sc.y, Math.max(0.5, rangePx), yawRad - halfFov, yawRad + halfFov);
        ctx.closePath();

        ctx.fillStyle = triggered
          ? 'rgba(244, 63, 94, 0.24)'
          : (isBp ? 'rgba(2, 132, 199, 0.12)' : 'rgba(56, 189, 248, 0.12)');
        ctx.fill();

        ctx.lineWidth = triggered ? 1.8 : 1.1;
        ctx.strokeStyle = triggered
          ? 'rgba(244, 63, 94, 0.85)'
          : (isBp ? 'rgba(2, 132, 199, 0.45)' : 'rgba(56, 189, 248, 0.45)');
        ctx.stroke();

        // Pulsing detection arc when person is inside cone
        if (triggered) {
          var wave = Math.max(0.5, (((this.pulsePhase * 0.45) % 1 + 1) % 1) * rangePx);
          ctx.beginPath();
          ctx.arc(sc.x, sc.y, wave, yawRad - halfFov, yawRad + halfFov);
          ctx.strokeStyle = 'rgba(244, 63, 94, ' + (1 - wave / Math.max(1, rangePx)).toFixed(2) + ')';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        // Yaw aim handle when selected
        if (isSel) {
          var hDist = Math.min(Number(d.range_m) || 4, 2.2) * this.scale;
          var hx = sc.x + Math.cos(yawRad) * hDist;
          var hy = sc.y + Math.sin(yawRad) * hDist;
          ctx.beginPath();
          ctx.moveTo(sc.x, sc.y);
          ctx.lineTo(hx, hy);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
          ctx.fillStyle = '#38bdf8';
          ctx.fill();
        }
        ctx.restore();
      }

      // Device marker dot
      var color = '#38bdf8';
      var glyph = '•';
      if (d.kind === 'radar') {
        color = isPointInRadar(d, this.person.x, this.person.y) ? '#f43f5e' : '#38bdf8';
        glyph = 'R';
      } else if (d.kind === 'speaker') {
        color = '#a78bfa';
        glyph = '♪';
      } else if (d.kind === 'light') {
        color = '#f59e0b';
        glyph = '☀';
      } else if (d.kind === 'thermostat') {
        color = '#f97316';
        glyph = '°';
      } else if (d.kind === 'washer') {
        color = '#10b981';
        glyph = 'W';
      } else {
        color = '#10b981';
        glyph = 'S';
      }

      ctx.beginPath();
      ctx.arc(sc.x, sc.y, isSel ? 9 : 7.5, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = isSel ? 2.5 : 1.5;
      ctx.strokeStyle = isBp ? '#ffffff' : '#090d14';
      ctx.stroke();

      ctx.fillStyle = '#090d14';
      ctx.font = '700 9px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(glyph, sc.x, sc.y + 0.5);
    }
  };

  Editor2D.prototype._drawPerson = function (ctx, isBp) {
    var ps = this.worldToScreen(this.person.x, this.person.y);
    var pulse = 12 + Math.sin(this.pulsePhase * 1.4) * 4;

    ctx.save();
    // Outer aura
    ctx.beginPath();
    ctx.arc(ps.x, ps.y, pulse, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(ps.x, ps.y, 14, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Inner token
    ctx.beginPath();
    ctx.arc(ps.x, ps.y, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#10b981';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Label pill
    var label = this.hasMovedPerson ? 'YOU' : 'DRAG ME';
    ctx.font = '700 9.5px ui-monospace, SFMono-Regular, monospace';
    var tw = ctx.measureText(label).width + 10;
    var bx = ps.x - tw * 0.5;
    var by = ps.y - 29;
    ctx.fillStyle = isBp ? 'rgba(13, 33, 66, 0.9)' : 'rgba(16, 185, 129, 0.92)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(bx, by, tw, 15, 4) : ctx.rect(bx, by, tw, 15);
    ctx.fill();
    ctx.fillStyle = isBp ? '#ffffff' : '#041310';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, ps.x, by + 8);
    ctx.restore();
  };

  Editor2D.prototype._drawDraftPoly = function (ctx, isBp) {
    ctx.save();
    ctx.beginPath();
    for (var i = 0; i < this.draftPoly.length; i++) {
      var p = this.worldToScreen(this.draftPoly[i][0], this.draftPoly[i][1]);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    if (this.hoverWorld) {
      var hs = this.worldToScreen(this.hoverWorld.x, this.hoverWorld.y);
      ctx.lineTo(hs.x, hs.y);
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Segment length readout
    if (this.hoverWorld && this.draftPoly.length > 0) {
      var prev = this.draftPoly[this.draftPoly.length - 1];
      var dist = Math.hypot(this.hoverWorld.x - prev[0], this.hoverWorld.y - prev[1]);
      var pA = this.worldToScreen(prev[0], prev[1]);
      var pB = this.worldToScreen(this.hoverWorld.x, this.hoverWorld.y);
      var mx = (pA.x + pB.x) * 0.5;
      var my = (pA.y + pB.y) * 0.5 - 10;
      ctx.font = '600 11px ui-monospace, SFMono-Regular, monospace';
      ctx.fillStyle = isBp ? '#0284c7' : '#38bdf8';
      ctx.textAlign = 'center';
      ctx.fillText(dist.toFixed(1) + ' m', mx, my);
    }

    // Vertices
    for (var j = 0; j < this.draftPoly.length; j++) {
      var vp = this.worldToScreen(this.draftPoly[j][0], this.draftPoly[j][1]);
      ctx.beginPath();
      ctx.arc(vp.x, vp.y, j === 0 ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = j === 0 ? '#10b981' : '#38bdf8';
      ctx.fill();
    }
    ctx.restore();
  };

  Editor2D.prototype._drawCalibration = function (ctx) {
    var p1 = this.worldToScreen(this.calibPoints[0].x, this.calibPoints[0].y);
    var p2 = this.calibPoints[1]
      ? this.worldToScreen(this.calibPoints[1].x, this.calibPoints[1].y)
      : (this.hoverWorld ? this.worldToScreen(this.hoverWorld.rawX, this.hoverWorld.rawY) : p1);

    ctx.save();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.setLineDash([]);

    [p1, p2].forEach(function (pt) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
    });
    ctx.restore();
  };

  Editor2D.prototype._drawScaleBar = function (ctx, w, h, isBp) {
    var meters = 2;
    if (this.scale < 25) meters = 5;
    else if (this.scale > 85) meters = 1;
    var barPx = meters * this.scale;
    var x = w - 122 - barPx;
    var y = h - 22;
    if (x < 160) return;

    ctx.save();
    ctx.strokeStyle = isBp ? '#1e3a5f' : '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 4);
    ctx.lineTo(x, y);
    ctx.lineTo(x + barPx, y);
    ctx.lineTo(x + barPx, y - 4);
    ctx.stroke();

    ctx.fillStyle = isBp ? '#1e3a5f' : '#94a3b8';
    ctx.font = '600 10.5px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(meters + ' m', x + barPx * 0.5, y - 7);
    ctx.restore();
  };

  F2T.Editor2D = Editor2D;
})(window);
