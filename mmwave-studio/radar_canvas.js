/**
 * radar_canvas.js — 60 FPS Interactive Dark-Mode Polar Radar & Room Canvas
 * Supports:
 *  - LD2410 Mode: 0..6.75m (9 concentric 0.75m gate rings g0..g8), ±60° FOV,
 *    sweeping radar line, live glowing target + breadcrumb trail,
 *    draggable virtual person, visual Ceiling Fan (g3-g4) & Pet/Curtain (g5) noise emitters,
 *    triggered gate arc highlights.
 *  - LD2450 Mode: 3 simultaneous draggable X/Y targets + 3 resizable/movable rectangular
 *    detection zones + 1 exclusion zone with real-time occupancy highlights.
 */
(function (root) {
  'use strict';

  const MAX_RANGE_M = 6.75; // 9 LD2410 gates × 0.75m (0..6.0m core + g8 6.0..6.75m)
  const GATE_STEP_M = 0.75;
  const FOV_HALF_DEG = 60;
  const FOV_HALF_RAD = (FOV_HALF_DEG * Math.PI) / 180;

  const ZONE_COLORS = [
    { stroke: '#38bdf8', fill: 'rgba(56, 189, 248, 0.14)', activeFill: 'rgba(56, 189, 248, 0.28)', label: '#7dd3fc' },
    { stroke: '#34d399', fill: 'rgba(52, 211, 153, 0.14)', activeFill: 'rgba(52, 211, 153, 0.28)', label: '#6ee7b7' },
    { stroke: '#a78bfa', fill: 'rgba(167, 139, 250, 0.14)', activeFill: 'rgba(167, 139, 250, 0.28)', label: '#c4b5fd' },
  ];
  const EXCL_COLOR = {
    stroke: '#f43f5e',
    fill: 'rgba(244, 63, 94, 0.14)',
    label: '#fda4af',
  };

  class RadarCanvas {
    constructor(canvas, state, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.state = state;
      this.cb = callbacks || {};

      this.width = 720;
      this.height = 460;
      this.dpr = 1;
      this.originX = 360;
      this.originY = 420;
      this.pxPerM = 58;

      this.sweepAngle = -FOV_HALF_RAD;
      this.sweepDir = 1;
      this.lastTime = performance.now();

      this.drag = null; // { kind: 'person'|'ld2450_target'|'zone_move'|'zone_corner'|'excl_move'|'excl_corner', ... }
      this.hoverCursor = 'default';

      this._bindEvents();
      this.resize();
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.width = Math.max(320, Math.floor(rect.width));
      this.height = Math.max(280, Math.floor(rect.height));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.canvas.style.width = this.width + 'px';
      this.canvas.style.height = this.height + 'px';

      this.originX = this.width * 0.5;
      this.originY = this.height - 34;
      const availH = this.height - 58;
      const availW = (this.width - 64) * 0.5;
      // At ±60°, max X extent at 6.75m is 6.75 * sin(60°) ≈ 5.85m
      const maxXNeeded = MAX_RANGE_M * Math.sin(FOV_HALF_RAD) + 0.35;
      this.pxPerM = Math.min(availH / MAX_RANGE_M, availW / maxXNeeded);
    }

    worldToScreen(xM, yM) {
      return {
        x: this.originX + xM * this.pxPerM,
        y: this.originY - yM * this.pxPerM,
      };
    }

    screenToWorld(sx, sy) {
      return {
        xM: (sx - this.originX) / this.pxPerM,
        yM: (this.originY - sy) / this.pxPerM,
      };
    }

    _getPointerPos(evt) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: evt.clientX - rect.left,
        y: evt.clientY - rect.top,
      };
    }

    _bindEvents() {
      this.canvas.addEventListener('pointerdown', (e) => this._onPointerDown(e));
      window.addEventListener('pointermove', (e) => this._onPointerMove(e));
      window.addEventListener('pointerup', () => this._onPointerUp());
    }

    _hitTestZone(sx, sy, z, isExcl) {
      if (!z.enabled) return null;
      const minX = Math.min(z.x1, z.x2) / 1000;
      const maxX = Math.max(z.x1, z.x2) / 1000;
      const minY = Math.min(z.y1, z.y2) / 1000;
      const maxY = Math.max(z.y1, z.y2) / 1000;

      const tl = this.worldToScreen(minX, maxY);
      const tr = this.worldToScreen(maxX, maxY);
      const bl = this.worldToScreen(minX, minY);
      const br = this.worldToScreen(maxX, minY);

      const corners = [
        { key: 'tl', p: tl },
        { key: 'tr', p: tr },
        { key: 'bl', p: bl },
        { key: 'br', p: br },
      ];
      for (let i = 0; i < corners.length; i++) {
        if (Math.hypot(sx - corners[i].p.x, sy - corners[i].p.y) <= 11) {
          return { kind: isExcl ? 'excl_corner' : 'zone_corner', corner: corners[i].key, zone: z };
        }
      }
      if (sx >= tl.x && sx <= br.x && sy >= tl.y && sy <= br.y) {
        const w = this.screenToWorld(sx, sy);
        return {
          kind: isExcl ? 'excl_move' : 'zone_move',
          zone: z,
          offsetXMm: w.xM * 1000 - z.x1,
          offsetYMm: w.yM * 1000 - z.y1,
          widthMm: z.x2 - z.x1,
          heightMm: z.y2 - z.y1,
        };
      }
      return null;
    }

    _onPointerDown(evt) {
      const pos = this._getPointerPos(evt);
      const st = this.state;

      if (st.mode === 'ld2410') {
        if (st.source === 'simulator') {
          const p = this.worldToScreen(st.sim.person.xM, st.sim.person.yM);
          if (Math.hypot(pos.x - p.x, pos.y - p.y) <= 22) {
            this.drag = { kind: 'person' };
            st.sim.autoWalk = false;
            this.canvas.setPointerCapture(evt.pointerId);
            if (this.cb.onSimChanged) this.cb.onSimChanged();
            return;
          }
          // Clicking anywhere inside radar teleports person smoothly if present
          const w = this.screenToWorld(pos.x, pos.y);
          if (w.yM >= 0.1 && w.yM <= MAX_RANGE_M + 0.5 && Math.abs(w.xM) <= 6.2) {
            st.sim.person.xM = w.xM;
            st.sim.person.yM = Math.max(0.15, w.yM);
            st.sim.person.present = true;
            st.sim.autoWalk = false;
            this.drag = { kind: 'person' };
            this.canvas.setPointerCapture(evt.pointerId);
            if (this.cb.onSimChanged) this.cb.onSimChanged();
          }
        }
      } else {
        // LD2450 mode: first hit-test draggable targets (if simulator)
        if (st.source === 'simulator') {
          for (let i = 0; i < st.ld2450.targets.length; i++) {
            const t = st.ld2450.targets[i];
            if (!t.active) continue;
            const tp = this.worldToScreen(t.xMm / 1000, t.yMm / 1000);
            if (Math.hypot(pos.x - tp.x, pos.y - tp.y) <= 18) {
              this.drag = { kind: 'ld2450_target', index: i };
              this.canvas.setPointerCapture(evt.pointerId);
              return;
            }
          }
        }

        // Next hit-test exclusion zone (corners + body)
        const exclHit = this._hitTestZone(pos.x, pos.y, st.ld2450.exclusionZone, true);
        if (exclHit) {
          this.drag = exclHit;
          this.canvas.setPointerCapture(evt.pointerId);
          return;
        }

        // Next hit-test detection zones
        for (let i = st.ld2450.zones.length - 1; i >= 0; i--) {
          const hit = this._hitTestZone(pos.x, pos.y, st.ld2450.zones[i], false);
          if (hit) {
            this.drag = hit;
            this.canvas.setPointerCapture(evt.pointerId);
            return;
          }
        }
      }
    }

    _onPointerMove(evt) {
      const pos = this._getPointerPos(evt);
      const w = this.screenToWorld(pos.x, pos.y);
      const st = this.state;

      if (!this.drag) {
        // Hover cursor update
        let cursor = 'crosshair';
        if (st.mode === 'ld2410' && st.source === 'simulator') {
          const p = this.worldToScreen(st.sim.person.xM, st.sim.person.yM);
          if (Math.hypot(pos.x - p.x, pos.y - p.y) <= 22) cursor = 'grab';
        } else if (st.mode === 'ld2450') {
          for (let i = 0; i < st.ld2450.targets.length; i++) {
            const t = st.ld2450.targets[i];
            if (!t.active) continue;
            const tp = this.worldToScreen(t.xMm / 1000, t.yMm / 1000);
            if (Math.hypot(pos.x - tp.x, pos.y - tp.y) <= 18) cursor = 'grab';
          }
          if (cursor === 'crosshair') {
            const eh = this._hitTestZone(pos.x, pos.y, st.ld2450.exclusionZone, true);
            if (eh) cursor = eh.kind.indexOf('corner') !== -1 ? 'nwse-resize' : 'move';
            else {
              for (let i = 0; i < st.ld2450.zones.length; i++) {
                const zh = this._hitTestZone(pos.x, pos.y, st.ld2450.zones[i], false);
                if (zh) {
                  cursor = zh.kind.indexOf('corner') !== -1 ? 'nwse-resize' : 'move';
                  break;
                }
              }
            }
          }
        }
        this.canvas.style.cursor = cursor;
        return;
      }

      this.canvas.style.cursor = 'grabbing';
      const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

      if (this.drag.kind === 'person') {
        st.sim.person.xM = clamp(w.xM, -5.8, 5.8);
        st.sim.person.yM = clamp(w.yM, 0.15, MAX_RANGE_M + 0.4);
        st.sim.person.present = true;
        if (this.cb.onSimChanged) this.cb.onSimChanged();
      } else if (this.drag.kind === 'ld2450_target') {
        const t = st.ld2450.targets[this.drag.index];
        t.xMm = Math.round(clamp(w.xM * 1000, -5200, 5200));
        t.yMm = Math.round(clamp(w.yM * 1000, 200, 6000));
        if (this.cb.onZonesChanged) this.cb.onZonesChanged();
      } else if (this.drag.kind === 'zone_move' || this.drag.kind === 'excl_move') {
        const z = this.drag.zone;
        const snap = (v) => Math.round(v / 50) * 50;
        let nx1 = snap(w.xM * 1000 - this.drag.offsetXMm);
        let ny1 = snap(w.yM * 1000 - this.drag.offsetYMm);
        nx1 = clamp(nx1, -4850, 4850 - this.drag.widthMm);
        ny1 = clamp(ny1, 100, 6000 - this.drag.heightMm);
        z.x1 = nx1;
        z.y1 = ny1;
        z.x2 = nx1 + this.drag.widthMm;
        z.y2 = ny1 + this.drag.heightMm;
        if (this.cb.onZonesChanged) this.cb.onZonesChanged();
      } else if (this.drag.kind === 'zone_corner' || this.drag.kind === 'excl_corner') {
        const z = this.drag.zone;
        const snap = (v) => Math.round(v / 50) * 50;
        const wx = snap(clamp(w.xM * 1000, -4850, 4850));
        const wy = snap(clamp(w.yM * 1000, 100, 6000));
        const minSize = 350;
        if (this.drag.corner === 'tl') {
          z.x1 = Math.min(wx, z.x2 - minSize);
          z.y2 = Math.max(wy, z.y1 + minSize);
        } else if (this.drag.corner === 'tr') {
          z.x2 = Math.max(wx, z.x1 + minSize);
          z.y2 = Math.max(wy, z.y1 + minSize);
        } else if (this.drag.corner === 'bl') {
          z.x1 = Math.min(wx, z.x2 - minSize);
          z.y1 = Math.min(wy, z.y2 - minSize);
        } else if (this.drag.corner === 'br') {
          z.x2 = Math.max(wx, z.x1 + minSize);
          z.y1 = Math.min(wy, z.y2 - minSize);
        }
        if (this.cb.onZonesChanged) this.cb.onZonesChanged();
      }
    }

    _onPointerUp() {
      if (this.drag) {
        this.drag = null;
        this.canvas.style.cursor = 'crosshair';
      }
    }

    render(now) {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;

      // Update radar sweep oscillation (-60° to +60°)
      this.sweepAngle += this.sweepDir * dt * 1.15;
      if (this.sweepAngle > FOV_HALF_RAD) {
        this.sweepAngle = FOV_HALF_RAD;
        this.sweepDir = -1;
      } else if (this.sweepAngle < -FOV_HALF_RAD) {
        this.sweepAngle = -FOV_HALF_RAD;
        this.sweepDir = 1;
      }

      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      this._drawBackground(ctx);
      this._drawPolarGrid(ctx);

      if (this.state.mode === 'ld2410') {
        this._drawLD2410GateHighlights(ctx);
        this._drawSweepBeam(ctx);
        this._drawNoiseSources(ctx, now);
        this._drawLD2410Target(ctx, now);
      } else {
        this._drawSweepBeam(ctx);
        this._drawLD2450Zones(ctx);
        this._drawLD2450Targets(ctx, now);
      }

      this._drawSensorOrigin(ctx);
      ctx.restore();
    }

    _drawBackground(ctx) {
      const grad = ctx.createRadialGradient(
        this.originX, this.originY, 10,
        this.originX, this.originY, MAX_RANGE_M * this.pxPerM * 1.15
      );
      grad.addColorStop(0, '#0f1c2e');
      grad.addColorStop(0.55, '#0a1220');
      grad.addColorStop(1, '#060a12');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);

      // Subtle cartesian room grid (1m spacing)
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)';
      ctx.lineWidth = 1;
      for (let xm = -6; xm <= 6; xm++) {
        const sx = this.originX + xm * this.pxPerM;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, this.height);
        ctx.stroke();
      }
      for (let ym = 0; ym <= 7; ym++) {
        const sy = this.originY - ym * this.pxPerM;
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(this.width, sy);
        ctx.stroke();
      }
    }

    _drawPolarGrid(ctx) {
      const ox = this.originX;
      const oy = this.originY;
      const maxR = MAX_RANGE_M * this.pxPerM;
      const startA = -Math.PI / 2 - FOV_HALF_RAD;
      const endA = -Math.PI / 2 + FOV_HALF_RAD;

      // FOV Wedge glow
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.arc(ox, oy, maxR, startA, endA);
      ctx.closePath();
      const fovGrad = ctx.createRadialGradient(ox, oy, 0, ox, oy, maxR);
      fovGrad.addColorStop(0, 'rgba(56, 189, 248, 0.12)');
      fovGrad.addColorStop(0.7, 'rgba(14, 165, 233, 0.045)');
      fovGrad.addColorStop(1, 'rgba(14, 165, 233, 0.015)');
      ctx.fillStyle = fovGrad;
      ctx.fill();
      ctx.restore();

      // Concentric 0.75m gate rings (g0..g8 -> 9 rings: 0.75m .. 6.75m)
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      for (let g = 0; g < 9; g++) {
        const distM = (g + 1) * GATE_STEP_M;
        const r = distM * this.pxPerM;
        const is6m = g === 7; // 6.00m

        ctx.beginPath();
        ctx.arc(ox, oy, r, startA, endA);
        ctx.strokeStyle = is6m
          ? 'rgba(56, 189, 248, 0.42)'
          : 'rgba(148, 163, 184, 0.18)';
        ctx.lineWidth = is6m ? 1.4 : 1;
        ctx.stroke();

        // Gate labels along left and right edges of the wedge
        const lx = ox + Math.cos(startA) * (r - 2) - 4;
        const ly = oy + Math.sin(startA) * (r - 2);
        ctx.fillStyle = is6m ? 'rgba(125, 211, 252, 0.92)' : 'rgba(148, 163, 184, 0.65)';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText('g' + g, lx, ly);

        // Distance label on right edge every other ring (1.50m, 3.00m, 4.50m, 6.00m)
        if (g % 2 === 1) {
          const rx = ox + Math.cos(endA) * (r + 5) + 3;
          const ry = oy + Math.sin(endA) * (r + 5);
          ctx.textAlign = 'left';
          ctx.fillText(distM.toFixed(2) + 'm', rx, ry);
        }
      }

      // Radial angle spokes (-60°, -30°, 0°, +30°, +60°)
      const angles = [-60, -30, 0, 30, 60];
      for (let i = 0; i < angles.length; i++) {
        const deg = angles[i];
        const rad = -Math.PI / 2 + (deg * Math.PI) / 180;
        const isBoundary = Math.abs(deg) === 60;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + Math.cos(rad) * maxR, oy + Math.sin(rad) * maxR);
        ctx.strokeStyle = isBoundary
          ? 'rgba(56, 189, 248, 0.45)'
          : 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = isBoundary ? 1.5 : 1;
        if (!isBoundary) ctx.setLineDash([4, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Angle degree badge at outer rim
        const pad = isBoundary ? 18 : 13;
        const tx = ox + Math.cos(rad) * (maxR + pad);
        const ty = oy + Math.sin(rad) * (maxR + pad) - (isBoundary ? 6 : 0);
        ctx.fillStyle = isBoundary ? 'rgba(125, 211, 252, 0.88)' : 'rgba(148, 163, 184, 0.55)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((deg > 0 ? '+' : '') + deg + '°', tx, ty);
      }
    }

    _drawLD2410GateHighlights(ctx) {
      const ld = this.state.ld2410;
      const ox = this.originX;
      const oy = this.originY;
      const startA = -Math.PI / 2 - FOV_HALF_RAD;
      const endA = -Math.PI / 2 + FOV_HALF_RAD;

      for (let g = 0; g < 9; g++) {
        const moveTrig = ld.movingGateEnergies[g] >= ld.moveThresholds[g] && g <= ld.maxMoveGate;
        const stillTrig = ld.stillGateEnergies[g] >= ld.stillThresholds[g] && g <= ld.maxStillGate;
        if (!moveTrig && !stillTrig) continue;

        const rInner = g * GATE_STEP_M * this.pxPerM;
        const rOuter = (g + 1) * GATE_STEP_M * this.pxPerM;
        const isFalseTrigger = this.state.source === 'simulator' && ld.gateFalseTrigger[g];

        ctx.save();
        ctx.beginPath();
        ctx.arc(ox, oy, rOuter, startA, endA);
        ctx.arc(ox, oy, Math.max(2, rInner), endA, startA, true);
        ctx.closePath();

        if (isFalseTrigger) {
          ctx.fillStyle = 'rgba(244, 63, 94, 0.18)';
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
        } else if (moveTrig) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.15)';
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        } else {
          ctx.fillStyle = 'rgba(52, 211, 153, 0.15)';
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
        }
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawSweepBeam(ctx) {
      const ox = this.originX;
      const oy = this.originY;
      const maxR = MAX_RANGE_M * this.pxPerM;
      const beamRad = -Math.PI / 2 + this.sweepAngle;
      const trailSpan = 0.22 * -this.sweepDir;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      if (trailSpan < 0) {
        ctx.arc(ox, oy, maxR, beamRad + trailSpan, beamRad);
      } else {
        ctx.arc(ox, oy, maxR, beamRad, beamRad + trailSpan);
      }
      ctx.closePath();
      const grad = ctx.createRadialGradient(ox, oy, 4, ox, oy, maxR);
      grad.addColorStop(0, 'rgba(34, 211, 238, 0.24)');
      grad.addColorStop(1, 'rgba(34, 211, 238, 0.02)');
      ctx.fillStyle = grad;
      ctx.fill();

      // Leading edge crisp beam
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.cos(beamRad) * maxR, oy + Math.sin(beamRad) * maxR);
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    _drawNoiseSources(ctx, now) {
      if (this.state.source !== 'simulator') return;
      const sim = this.state.sim;
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.006);

      // Ceiling Fan / AC Draft Noise in g3-g4 (~3.05m, +31°)
      if (sim.fanNoise) {
        const p = this.worldToScreen(1.58, 2.60);
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 146, 60, ' + (0.35 + 0.3 * pulse) + ')';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 14 + pulse * 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Spinning fan blades icon
        ctx.translate(p.x, p.y);
        ctx.rotate(now * 0.006);
        ctx.fillStyle = '#fb923c';
        for (let b = 0; b < 3; b++) {
          ctx.rotate((Math.PI * 2) / 3);
          ctx.beginPath();
          ctx.ellipse(6, 0, 6, 2.3, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        ctx.fillStyle = '#fdba74';
        ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Ceiling Fan / AC (g3–g4)', p.x + 10, p.y - 22);
      }

      // Sleeping Pet / Curtain Sway in g5 (~4.15m, -30°)
      if (sim.petNoise) {
        const p = this.worldToScreen(-2.05, 3.60);
        ctx.save();
        ctx.strokeStyle = 'rgba(52, 211, 153, ' + (0.32 + 0.25 * pulse) + ')';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 12 + pulse * 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#6ee7b7';
        ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Pet / Curtain (g5)', p.x, p.y + 21);
      }
    }

    _drawLD2410Target(ctx, now) {
      const st = this.state;

      // Breadcrumb trail
      const trail = st.ld2410.trail;
      for (let i = 0; i < trail.length; i++) {
        const pt = trail[i];
        const alpha = ((i + 1) / trail.length) * 0.48;
        const sp = this.worldToScreen(pt.xM, pt.yM);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.2 + (i / trail.length) * 2.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56, 189, 248, ' + alpha.toFixed(3) + ')';
        ctx.fill();
      }

      // In simulator mode, draw draggable virtual person
      if (st.source === 'simulator' && st.sim.person.present) {
        const px = st.sim.person.xM;
        const py = st.sim.person.yM;
        const sp = this.worldToScreen(px, py);
        const dist = Math.hypot(px, py);
        const angRad = Math.atan2(px, py);
        const angDeg = (angRad * 180) / Math.PI;
        const inFov = Math.abs(angDeg) <= FOV_HALF_DEG && dist <= MAX_RANGE_M;
        const gate = Math.min(8, Math.floor(dist / GATE_STEP_M));
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);

        ctx.save();
        // Outer glow ring
        const glowColor = !inFov
          ? 'rgba(148, 163, 184, 0.35)'
          : st.sim.person.posture === 'still'
            ? 'rgba(52, 211, 153, 0.45)'
            : 'rgba(56, 189, 248, 0.5)';
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 13 + pulse * 6, 0, Math.PI * 2);
        ctx.fillStyle = glowColor;
        ctx.fill();

        // Core target dot
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = !inFov ? '#94a3b8' : (st.sim.person.posture === 'still' ? '#10b981' : '#38bdf8');
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        // HUD callout tag
        const label = inFov
          ? (dist.toFixed(2) + 'm • ' + (angDeg >= 0 ? '+' : '') + Math.round(angDeg) + '° • g' + gate)
          : 'Outside FOV';
        ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
        const tw = ctx.measureText(label).width + 14;
        const bx = sp.x - tw / 2;
        const by = sp.y - 31;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.strokeStyle = inFov ? 'rgba(56, 189, 248, 0.65)' : 'rgba(148, 163, 184, 0.5)';
        ctx.lineWidth = 1;
        this._roundRect(ctx, bx, by, tw, 20, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, sp.x, by + 10);
        ctx.restore();
      } else if (st.source === 'webserial' && st.ld2410.hasTarget) {
        // Real LD2410 only reports 1D range (no azimuth), so draw glowing range arc + center marker!
        const distM = st.ld2410.detectionDistanceM || st.ld2410.movingDistanceM || st.ld2410.stillDistanceM;
        const r = Math.min(distM, MAX_RANGE_M) * this.pxPerM;
        const startA = -Math.PI / 2 - FOV_HALF_RAD;
        const endA = -Math.PI / 2 + FOV_HALF_RAD;

        ctx.save();
        ctx.beginPath();
        ctx.arc(this.originX, this.originY, r, startA, endA);
        ctx.strokeStyle = st.ld2410.hasMovingTarget ? '#38bdf8' : '#10b981';
        ctx.lineWidth = 3;
        ctx.stroke();

        const sp = this.worldToScreen(0, Math.min(distM, MAX_RANGE_M));
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = '#f8fafc';
        ctx.fill();
        ctx.restore();
      }
    }

    _drawLD2450Zones(ctx) {
      const ld50 = this.state.ld2450;

      // Draw detection zones 1..3
      for (let i = 0; i < ld50.zones.length; i++) {
        const z = ld50.zones[i];
        if (!z.enabled) continue;
        const palette = ZONE_COLORS[i % ZONE_COLORS.length];
        const count = ld50.zoneCounts[i] || 0;
        this._drawZoneRect(ctx, z, palette, count > 0, z.name + ' (' + count + ')');
      }

      // Draw exclusion zone on top
      if (ld50.exclusionZone.enabled) {
        this._drawZoneRect(ctx, ld50.exclusionZone, EXCL_COLOR, false, '✕ ' + ld50.exclusionZone.name, true);
      }
    }

    _drawZoneRect(ctx, z, palette, occupied, label, isExcl) {
      const minX = Math.min(z.x1, z.x2) / 1000;
      const maxX = Math.max(z.x1, z.x2) / 1000;
      const minY = Math.min(z.y1, z.y2) / 1000;
      const maxY = Math.max(z.y1, z.y2) / 1000;

      const tl = this.worldToScreen(minX, maxY);
      const br = this.worldToScreen(maxX, minY);
      const w = br.x - tl.x;
      const h = br.y - tl.y;

      ctx.save();
      ctx.fillStyle = occupied && palette.activeFill ? palette.activeFill : palette.fill;
      ctx.strokeStyle = palette.stroke;
      ctx.lineWidth = occupied ? 2.2 : 1.5;
      if (isExcl) ctx.setLineDash([6, 4]);
      ctx.fillRect(tl.x, tl.y, w, h);
      ctx.strokeRect(tl.x, tl.y, w, h);
      ctx.setLineDash([]);

      // Diagonal hatch for exclusion zone
      if (isExcl) {
        ctx.beginPath();
        ctx.rect(tl.x, tl.y, w, h);
        ctx.clip();
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.22)';
        ctx.lineWidth = 1;
        for (let d = -h; d < w + h; d += 12) {
          ctx.moveTo(tl.x + d, tl.y);
          ctx.lineTo(tl.x + d - h, tl.y + h);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Corner resize handles
      const corners = [
        [tl.x, tl.y],
        [br.x, tl.y],
        [tl.x, br.y],
        [br.x, br.y],
      ];
      ctx.fillStyle = palette.stroke;
      for (let c = 0; c < corners.length; c++) {
        ctx.fillRect(corners[c][0] - 3.5, corners[c][1] - 3.5, 7, 7);
      }

      // Label
      ctx.fillStyle = palette.label;
      ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(label, tl.x + 6, tl.y + 5);
    }

    _drawLD2450Targets(ctx, now) {
      const ld50 = this.state.ld2450;
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);
      const colors = ['#38bdf8', '#fbbf24', '#c084fc'];

      for (let i = 0; i < ld50.targets.length; i++) {
        const t = ld50.targets[i];
        if (!t.active) continue;
        const sp = this.worldToScreen(t.xMm / 1000, t.yMm / 1000);
        const excluded = ld50.targetExcluded[i];
        const col = excluded ? '#fb7185' : colors[i % colors.length];

        ctx.save();
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 11 + pulse * 5, 0, Math.PI * 2);
        ctx.fillStyle = excluded ? 'rgba(244, 63, 94, 0.25)' : 'rgba(56, 189, 248, 0.24)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        const tag = 'T' + t.id + (excluded ? ' (EXCL)' : '') + ' (' + (t.xMm / 1000).toFixed(1) + ',' + (t.yMm / 1000).toFixed(1) + 'm)';
        ctx.fillText(tag, sp.x, sp.y - 12);
        ctx.restore();
      }
    }

    _drawSensorOrigin(ctx) {
      const ox = this.originX;
      const oy = this.originY;
      ctx.save();
      ctx.fillStyle = '#0ea5e9';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ox, oy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(this.state.mode === 'ld2410' ? 'HLK-LD2410 (24GHz)' : 'HLK-LD2450 (24GHz)', ox, oy + 10);
      ctx.restore();
    }

    _roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }
  }

  root.MMWaveRadarCanvas = RadarCanvas;
}(typeof self !== 'undefined' ? self : this));
