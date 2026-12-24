/**
 * app.js — mmWaveStudio V1 Main Application Controller
 * Ties together:
 *  - Real LD2410 / LD2450 binary frame synthesis (simulator) & WebSerial stream parsing
 *  - 60 FPS Polar Radar Canvas (radar_canvas.js)
 *  - Interactive 9-Gate Moving & Still Threshold Equalizer
 *  - 1-Click "Auto-Calibrate Empty Room (5s)" Wizard
 *  - LD2450 Multi-Zone Editor (3 detection + 1 exclusion zone)
 *  - Live ESPHome YAML Exporter + Diff Viewer + Copy/Download
 */
(function () {
  'use strict';

  const Proto = window.MMWaveProto;
  const Exporter = window.MMWaveExporter;
  const RadarCanvas = window.MMWaveRadarCanvas;

  const GATE_STEP_M = 0.75;
  const FACTORY_MOVE_THR = Exporter.DEFAULT_LD2410_CONFIG.moveThresholds.slice();
  const FACTORY_STILL_THR = Exporter.DEFAULT_LD2410_CONFIG.stillThresholds.slice();

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  const state = {
    mode: 'ld2410', // 'ld2410' | 'ld2450'
    source: 'simulator', // 'simulator' | 'webserial'
    viewTab: 'yaml', // 'yaml' | 'diff' | 'frames'
    deviceName: 'living_room_radar',
    boardKey: 'esp32',
    baudRate: 256000,
    includeGateSensors: false,
    calibMargin: 15,

    sim: {
      person: {
        xM: -0.78,
        yM: 1.56,
        posture: 'walking', // 'walking' | 'still' | 'absent'
        present: true,
      },
      autoWalk: false,
      fanNoise: true,   // persistent moving spikes in g3-g4 -> immediately shows false triggers!
      petNoise: true,   // static energy in g5 -> immediately shows static false trigger!
      phase: 0,
    },

    calibration: {
      active: false,
      startedAt: 0,
      durationMs: 5000,      // simulator
      liveDurationMs: 30000, // real sensor: longer than one fan or curtain cycle
      liveDelayMs: 15000,    // real sensor: time to leave the room
      runMs: 5000,
      samples: 0,
      prevPresent: true,
      peakMove: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      peakStill: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      hasPeaks: false,
    },

    ld2410: {
      timeoutSec: 5,
      maxMoveGate: 8,
      maxStillGate: 8,
      moveThresholds: FACTORY_MOVE_THR.slice(),
      stillThresholds: FACTORY_STILL_THR.slice(),
      movingGateEnergies: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      stillGateEnergies: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      gateFalseTrigger: [false, false, false, false, false, false, false, false, false],
      hasTarget: false,
      hasMovingTarget: false,
      hasStillTarget: false,
      movingDistanceM: 0,
      stillDistanceM: 0,
      detectionDistanceM: 0,
      movingEnergy: 0,
      stillEnergy: 0,
      trail: [],
    },

    ld2450: {
      zones: deepClone(Exporter.DEFAULT_LD2450_CONFIG.zones),
      exclusionZone: deepClone(Exporter.DEFAULT_LD2450_CONFIG.exclusionZone),
      targets: [
        { id: 1, active: true, xMm: -550, yMm: 1550, speedCms: 18, resolutionMm: 360 },
        { id: 2, active: true, xMm: 600, yMm: 3450, speedCms: -6, resolutionMm: 360 },
        { id: 3, active: true, xMm: 150, yMm: 2850, speedCms: 42, resolutionMm: 360 }, // inside fan exclusion box
      ],
      zoneCounts: [0, 0, 0],
      targetExcluded: [false, false, false],
    },

    frameLog: [],
    lastRawHex: '',
    fps: 60,
  };

  // Real binary stream parsers (even simulator feeds real serialized bytes through these!)
  const simLd2410Parser = new Proto.LD2410StreamParser();
  const simLd2450Parser = new Proto.LD2450StreamParser();

  // DOM References
  const el = {
    btnMode2410: document.getElementById('btn-mode-ld2410'),
    btnMode2450: document.getElementById('btn-mode-ld2450'),
    sourcePill: document.getElementById('source-pill'),
    sourcePillText: document.getElementById('source-pill-text'),
    btnWebSerial: document.getElementById('btn-webserial'),
    btnAutoCalib: document.getElementById('btn-auto-calibrate'),
    noticeStrip: document.getElementById('notice-strip'),
    noticeText: document.getElementById('notice-text'),
    calibWrap: document.getElementById('calib-progress-wrap'),
    calibTimer: document.getElementById('calib-timer-text'),
    calibFill: document.getElementById('calib-progress-fill'),
    radarCanvas: document.getElementById('radar-canvas'),
    radarTitle: document.getElementById('radar-title'),
    radarSubtitle: document.getElementById('radar-subtitle'),
    hudState: document.getElementById('hud-state'),
    hudDist: document.getElementById('hud-dist'),
    hudFalse: document.getElementById('hud-false'),
    hudFps: document.getElementById('hud-fps'),
    hudHint: document.getElementById('hud-hint'),
    simBar2410: document.getElementById('sim-bar-ld2410'),
    simBar2450: document.getElementById('sim-bar-ld2450'),
    toggleFan: document.getElementById('toggle-fan'),
    togglePet: document.getElementById('toggle-pet'),
    toggleAutoWalk: document.getElementById('toggle-autowalk'),
    marginSlider: document.getElementById('margin-slider'),
    marginValue: document.getElementById('margin-value'),
    panelEq: document.getElementById('panel-equalizer'),
    eqGrid: document.getElementById('eq-grid'),
    btnPresetFactory: document.getElementById('btn-preset-factory'),
    btnPresetBedroom: document.getElementById('btn-preset-bedroom'),
    panelZones: document.getElementById('panel-zones'),
    zonesBody: document.getElementById('zones-body'),
    btnResetZones: document.getElementById('btn-reset-zones'),
    deviceName: document.getElementById('device-name'),
    boardSelect: document.getElementById('board-select'),
    baudSelect: document.getElementById('baud-select'),
    chkGateSensors: document.getElementById('chk-gate-sensors'),
    wrapGateSensors: document.getElementById('wrap-gate-sensors'),
    tabYaml: document.getElementById('tab-yaml'),
    tabDiff: document.getElementById('tab-diff'),
    tabFrames: document.getElementById('tab-frames'),
    btnCopyYaml: document.getElementById('btn-copy-yaml'),
    btnDownloadYaml: document.getElementById('btn-download-yaml'),
    diffBadge: document.getElementById('diff-badge'),
    codeViewer: document.getElementById('code-viewer'),
    protoStats: document.getElementById('proto-stats'),
    protoRate: document.getElementById('proto-rate'),
    protoHex: document.getElementById('proto-hex'),
    toast: document.getElementById('toast'),
  };

  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.remove('show');
    }, 2800);
  }

  // --- WebSerial Setup ---
  const serial = new Proto.WebSerialConnector({
    mode: state.mode,
    onFrame: function (frame) {
      handleParsedFrame(frame);
    },
    onStatus: function (status, msg) {
      // The data source may change here: never finish a calibration on mixed or missing data.
      if (state.calibration.active) cancelCalibration();
      if (status === 'connected') {
        state.source = 'webserial';
        state.ld2410.movingGateEnergies.fill(0); // drop simulator values
        state.ld2410.stillGateEnergies.fill(0);
        el.sourcePill.className = 'pill';
        el.sourcePillText.textContent = 'WebSerial Live';
        el.btnWebSerial.textContent = 'Disconnect Serial';
        el.noticeText.textContent = msg;
      } else {
        state.source = 'simulator';
        el.sourcePill.className = 'pill sim';
        el.sourcePillText.textContent = 'Interactive Simulator';
        el.btnWebSerial.textContent = 'Connect WebSerial';
        el.noticeText.textContent = msg;
      }
      if (status === 'unsupported') {
        showToast('WebSerial unavailable in this browser — Simulator active.');
      }
    },
  });

  if (!Proto.WebSerialConnector.isSupported()) {
    el.btnWebSerial.title = 'WebSerial requires Chrome/Edge over HTTPS or localhost (Simulator active)';
  }

  // --- Equalizer DOM Builder & Pointer Dragging ---
  const eqDom = [];
  function buildEqualizer() {
    el.eqGrid.innerHTML = '';
    for (let g = 0; g < 9; g++) {
      const col = document.createElement('div');
      col.className = 'gate-col';
      col.dataset.gate = String(g);

      const status = document.createElement('div');
      status.className = 'gate-status';
      status.textContent = 'QUIET';

      const track = document.createElement('div');
      track.className = 'gate-track';
      track.title = 'Drag orange (moving) or cyan (still) threshold line for g' + g;

      const bars = document.createElement('div');
      bars.className = 'gate-bars';
      const moveBar = document.createElement('div');
      moveBar.className = 'energy-bar move';
      const stillBar = document.createElement('div');
      stillBar.className = 'energy-bar still';
      bars.appendChild(moveBar);
      bars.appendChild(stillBar);

      const peakLine = document.createElement('div');
      peakLine.className = 'peak-line move-peak';

      const moveThr = document.createElement('div');
      moveThr.className = 'thr-handle move-thr';
      moveThr.innerHTML = '<span class="thr-knob"></span>';

      const stillThr = document.createElement('div');
      stillThr.className = 'thr-handle still-thr';
      stillThr.innerHTML = '<span class="thr-knob"></span>';

      track.appendChild(bars);
      track.appendChild(peakLine);
      track.appendChild(moveThr);
      track.appendChild(stillThr);

      const meta = document.createElement('div');
      meta.className = 'gate-meta';
      const distLabel = ((g + 1) * GATE_STEP_M).toFixed(2) + 'm';
      meta.innerHTML =
        '<div class="gate-name">g' + g + '</div>' +
        '<div class="gate-dist">' + distLabel + '</div>' +
        '<div class="gate-nums"><span class="m-num">M:0</span> <span class="s-num">S:0</span></div>';

      col.appendChild(status);
      col.appendChild(track);
      col.appendChild(meta);
      el.eqGrid.appendChild(col);

      const mNumEl = meta.querySelector('.m-num');
      const sNumEl = meta.querySelector('.s-num');

      eqDom.push({
        status: status,
        track: track,
        moveBar: moveBar,
        stillBar: stillBar,
        peakLine: peakLine,
        moveThr: moveThr,
        stillThr: stillThr,
        mNum: mNumEl,
        sNum: sNumEl,
      });

      attachGateDrag(g, track, moveThr, stillThr);
    }
    syncThresholdHandles();
  }

  function attachGateDrag(gateIndex, track, moveHandle, stillHandle) {
    let activeType = null;

    function updateFromClientY(clientY) {
      const rect = track.getBoundingClientRect();
      const ratio = 1 - (clientY - rect.top) / rect.height;
      const val = Math.max(0, Math.min(100, Math.round(ratio * 100)));
      if (activeType === 'move') {
        state.ld2410.moveThresholds[gateIndex] = val;
      } else if (activeType === 'still') {
        state.ld2410.stillThresholds[gateIndex] = val;
      }
      syncThresholdHandles();
      refreshYamlOutput();
    }

    function onDown(e, forcedType) {
      e.preventDefault();
      if (forcedType) {
        activeType = forcedType;
      } else {
        // Click directly on track: pick whichever threshold handle is closer (or left=move, right=still)
        const rect = track.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / rect.width;
        activeType = relX < 0.5 ? 'move' : 'still';
      }
      updateFromClientY(e.clientY);

      function onMove(ev) {
        updateFromClientY(ev.clientY);
      }
      function onUp() {
        activeType = null;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      }
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    }

    moveHandle.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      onDown(e, 'move');
    });
    stillHandle.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      onDown(e, 'still');
    });
    track.addEventListener('pointerdown', function (e) {
      onDown(e, null);
    });
  }

  function syncThresholdHandles() {
    for (let g = 0; g < 9; g++) {
      const d = eqDom[g];
      if (!d) continue;
      const mv = state.ld2410.moveThresholds[g];
      const st = state.ld2410.stillThresholds[g];
      d.moveThr.style.bottom = mv + '%';
      d.stillThr.style.bottom = st + '%';
      d.mNum.textContent = 'M:' + mv;
      d.sNum.textContent = 'S:' + st;

      if (state.calibration.hasPeaks || state.calibration.active) {
        const pk = Math.max(state.calibration.peakMove[g], state.calibration.peakStill[g]);
        d.peakLine.style.bottom = Math.min(100, pk) + '%';
        d.peakLine.classList.add('visible');
      } else {
        d.peakLine.classList.remove('visible');
      }
    }
  }

  // --- LD2450 Zone Inspector DOM ---
  function renderZonesPanel() {
    const ld50 = state.ld2450;
    const htmlParts = [];
    const zoneColors = ['#38bdf8', '#34d399', '#a78bfa'];

    for (let i = 0; i < ld50.zones.length; i++) {
      const z = ld50.zones[i];
      const count = ld50.zoneCounts[i] || 0;
      const x1 = Math.min(z.x1, z.x2);
      const x2 = Math.max(z.x1, z.x2);
      const y1 = Math.min(z.y1, z.y2);
      const y2 = Math.max(z.y1, z.y2);
      htmlParts.push(
        '<div class="zone-row">' +
          '<input type="checkbox" data-zcheck="' + i + '" ' + (z.enabled ? 'checked' : '') + ' />' +
          '<input class="zone-name-input" style="color:' + zoneColors[i] + '" data-zname="' + i + '" value="' + escapeAttr(z.name) + '" />' +
          '<div class="zone-coords">X: [' + x1 + ', ' + x2 + '] mm &nbsp;|&nbsp; Y: [' + y1 + ', ' + y2 + '] mm</div>' +
          '<span class="pill ' + (count > 0 ? '' : 'sim') + '">' + count + ' target' + (count === 1 ? '' : 's') + '</span>' +
        '</div>'
      );
    }

    const ex = ld50.exclusionZone;
    const ex1 = Math.min(ex.x1, ex.x2);
    const ex2 = Math.max(ex.x1, ex.x2);
    const ey1 = Math.min(ex.y1, ex.y2);
    const ey2 = Math.max(ex.y1, ex.y2);
    const exclCount = ld50.targetExcluded.filter(Boolean).length;
    htmlParts.push(
      '<div class="zone-row excl">' +
        '<input type="checkbox" data-exclcheck="1" ' + (ex.enabled ? 'checked' : '') + ' />' +
        '<input class="zone-name-input" style="color:#fda4af" data-exclname="1" value="' + escapeAttr(ex.name) + '" />' +
        '<div class="zone-coords">X: [' + ex1 + ', ' + ex2 + '] mm &nbsp;|&nbsp; Y: [' + ey1 + ', ' + ey2 + '] mm</div>' +
        '<span class="pill danger">' + exclCount + ' masked</span>' +
      '</div>'
    );

    el.zonesBody.innerHTML = htmlParts.join('');

    el.zonesBody.querySelectorAll('[data-zcheck]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        const idx = Number(inp.dataset.zcheck);
        state.ld2450.zones[idx].enabled = inp.checked;
        refreshYamlOutput();
      });
    });
    el.zonesBody.querySelectorAll('[data-zname]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        const idx = Number(inp.dataset.zname);
        state.ld2450.zones[idx].name = inp.value;
        refreshYamlOutput();
      });
    });
    const exChk = el.zonesBody.querySelector('[data-exclcheck]');
    if (exChk) {
      exChk.addEventListener('change', function () {
        state.ld2450.exclusionZone.enabled = exChk.checked;
        refreshYamlOutput();
      });
    }
    const exName = el.zonesBody.querySelector('[data-exclname]');
    if (exName) {
      exName.addEventListener('input', function () {
        state.ld2450.exclusionZone.name = exName.value;
        refreshYamlOutput();
      });
    }
  }

  function escapeAttr(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }

  // --- Simulator Physics + Real Binary Frame Synthesis ---
  function stepSimulator(now) {
    state.sim.phase = now * 0.001;

    if (state.mode === 'ld2410') {
      if (state.sim.autoWalk && state.sim.person.present && !state.calibration.active) {
        const t = state.sim.phase * 0.55;
        state.sim.person.xM = Math.sin(t) * 1.9;
        state.sim.person.yM = 2.6 + Math.cos(t * 0.7) * 1.3;
      }

      // Compute realistic per-gate moving & still energy (0..100)
      const moveG = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      const stillG = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      const personGateMask = [false, false, false, false, false, false, false, false, false];

      // Ambient thermal RF floor (~3..9)
      for (let g = 0; g < 9; g++) {
        const jitterM = Math.sin(state.sim.phase * (4.1 + g * 0.7)) * 2.5 + Math.random() * 2.2;
        const jitterS = Math.cos(state.sim.phase * (3.3 + g * 0.5)) * 2.0 + Math.random() * 2.0;
        moveG[g] = Math.max(2, Math.round(5 + jitterM));
        stillG[g] = Math.max(2, Math.round(4 + jitterS));
      }

      // Noise source 1: Ceiling Fan / AC Draft -> persistent moving spikes in g3 and g4!
      if (state.sim.fanNoise) {
        const fanOsc = 0.5 + 0.5 * Math.sin(state.sim.phase * 7.2);
        moveG[3] = Math.max(moveG[3], Math.round(42 + fanOsc * 16 + Math.random() * 4));
        moveG[4] = Math.max(moveG[4], Math.round(32 + (1 - fanOsc) * 14 + Math.random() * 4));
        stillG[3] = Math.max(stillG[3], Math.round(18 + fanOsc * 6));
      }

      // Noise source 2: Sleeping Pet / Curtain Sway -> static energy in g5 (and mild g4/g6 bleed)
      if (state.sim.petNoise) {
        const sway = 0.5 + 0.5 * Math.sin(state.sim.phase * 2.3);
        stillG[5] = Math.max(stillG[5], Math.round(38 + sway * 11 + Math.random() * 3));
        moveG[5] = Math.max(moveG[5], Math.round(12 + sway * 5));
        stillG[4] = Math.max(stillG[4], Math.round(16 + sway * 4));
      }

      // Virtual Person contribution (if present & inside ±60° FOV)
      const p = state.sim.person;
      let personDistM = 0;
      let personInFov = false;
      if (p.present && p.posture !== 'absent') {
        personDistM = Math.hypot(p.xM, p.yM);
        const angDeg = Math.abs((Math.atan2(p.xM, p.yM) * 180) / Math.PI);
        personInFov = angDeg <= 60 && personDistM <= 6.75;
        if (personInFov) {
          const pGate = Math.min(8, Math.floor(personDistM / GATE_STEP_M));
          personGateMask[pGate] = true;
          const rangeAtten = Math.max(0.55, 1 - personDistM / 12);
          const breathe = Math.sin(state.sim.phase * 3.1) * 5;
          if (p.posture === 'walking') {
            moveG[pGate] = Math.min(100, Math.round(88 * rangeAtten + breathe));
            stillG[pGate] = Math.min(100, Math.round(78 * rangeAtten + breathe * 0.7));
            if (pGate > 0) {
              moveG[pGate - 1] = Math.max(moveG[pGate - 1], Math.round(30 * rangeAtten));
            }
            if (pGate < 8) {
              moveG[pGate + 1] = Math.max(moveG[pGate + 1], Math.round(24 * rangeAtten));
            }
          } else {
            // Sitting still: strong micro-motion still energy, low moving energy
            moveG[pGate] = Math.max(moveG[pGate], Math.round(18 * rangeAtten + Math.abs(breathe)));
            stillG[pGate] = Math.min(100, Math.round(84 * rangeAtten + breathe));
          }
        }
      }

      // Evaluate threshold triggers per gate
      let hasMove = false;
      let hasStill = false;
      let moveDistCm = 0;
      let moveEnergyMax = 0;
      let stillDistCm = 0;
      let stillEnergyMax = 0;

      for (let g = 0; g < 9; g++) {
        const mTrig = g <= state.ld2410.maxMoveGate && moveG[g] >= state.ld2410.moveThresholds[g];
        const sTrig = g <= state.ld2410.maxStillGate && stillG[g] >= state.ld2410.stillThresholds[g];
        state.ld2410.gateFalseTrigger[g] = (mTrig || sTrig) && !personGateMask[g];

        if (mTrig) {
          hasMove = true;
          if (moveG[g] > moveEnergyMax) {
            moveEnergyMax = moveG[g];
            moveDistCm = personGateMask[g] && personInFov
              ? Math.round(personDistM * 100)
              : Math.round((g + 0.5) * GATE_STEP_M * 100);
          }
        }
        if (sTrig) {
          hasStill = true;
          if (stillG[g] > stillEnergyMax) {
            stillEnergyMax = stillG[g];
            stillDistCm = personGateMask[g] && personInFov
              ? Math.round(personDistM * 100)
              : Math.round((g + 0.5) * GATE_STEP_M * 100);
          }
        }
      }

      const targetState = (hasMove ? 1 : 0) | (hasStill ? 2 : 0);
      const detectDistCm = hasMove && hasStill
        ? Math.min(moveDistCm, stillDistCm)
        : (hasMove ? moveDistCm : stillDistCm);

      // Build REAL LD2410 binary engineering frame & parse it back through LD2410StreamParser!
      const rawBytes = Proto.buildLD2410EngineeringFrame({
        targetState: targetState,
        movingDistanceCm: moveDistCm,
        movingEnergy: moveEnergyMax,
        stillDistanceCm: stillDistCm,
        stillEnergy: stillEnergyMax,
        detectionDistanceCm: detectDistCm,
        movingGateEnergies: moveG,
        stillGateEnergies: stillG,
        lightSensor: 142,
        outPinState: targetState !== 0,
      });

      const parsedFrames = simLd2410Parser.push(rawBytes);
      if (parsedFrames.length > 0) {
        handleParsedFrame(parsedFrames[0]);
      }

      // Trail breadcrumb
      if (p.present && p.posture !== 'absent') {
        const tr = state.ld2410.trail;
        const last = tr[tr.length - 1];
        if (!last || Math.hypot(last.xM - p.xM, last.yM - p.yM) > 0.05) {
          tr.push({ xM: p.xM, yM: p.yM });
          if (tr.length > 26) tr.shift();
        }
      }
    } else {
      // LD2450 simulator: slight organic jitter on active targets & round-trip through LD2450StreamParser
      const raw50 = Proto.buildLD2450Frame(state.ld2450.targets);
      const parsed50 = simLd2450Parser.push(raw50);
      if (parsed50.length > 0) {
        handleParsedFrame(parsed50[0]);
      }
    }
  }

  function handleParsedFrame(frame) {
    state.lastRawHex = frame.rawHex || '';

    // Append to compact rolling binary log (max 40 entries)
    state.frameLog.unshift(
      '[' + new Date().toLocaleTimeString('en-GB', { hour12: false }) + '] ' +
      frame.protocol.toUpperCase() + ' ' +
      (frame.mode ? '(' + frame.mode + ') ' : '') +
      frame.rawHex
    );
    if (state.frameLog.length > 40) state.frameLog.pop();

    if (frame.protocol === 'ld2410') {
      const ld = state.ld2410;
      ld.hasTarget = frame.hasTarget;
      ld.hasMovingTarget = frame.hasMovingTarget;
      ld.hasStillTarget = frame.hasStillTarget;
      ld.movingDistanceM = frame.movingDistanceM;
      ld.stillDistanceM = frame.stillDistanceM;
      ld.detectionDistanceM = frame.detectionDistanceM;
      ld.movingEnergy = frame.movingEnergy;
      ld.stillEnergy = frame.stillEnergy;

      if (frame.movingGateEnergies) {
        for (let g = 0; g < 9 && g < frame.movingGateEnergies.length; g++) {
          ld.movingGateEnergies[g] = frame.movingGateEnergies[g];
        }
      }
      if (frame.stillGateEnergies) {
        for (let g = 0; g < 9 && g < frame.stillGateEnergies.length; g++) {
          ld.stillGateEnergies[g] = frame.stillGateEnergies[g];
        }
      }

      // Calibration peak recording (works for BOTH Simulator & Live WebSerial!)
      if (state.calibration.active && frame.movingGateEnergies && performance.now() >= state.calibration.startedAt) {
        state.calibration.samples++;
        for (let g = 0; g < 9; g++) {
          if (ld.movingGateEnergies[g] > state.calibration.peakMove[g]) {
            state.calibration.peakMove[g] = ld.movingGateEnergies[g];
          }
          if (ld.stillGateEnergies[g] > state.calibration.peakStill[g]) {
            state.calibration.peakStill[g] = ld.stillGateEnergies[g];
          }
        }
      }
    } else if (frame.protocol === 'ld2450') {
      if (state.source === 'webserial') {
        state.ld2450.targets = frame.targets;
      }
      evaluateLD2450Zones();
    }
  }

  function evaluateLD2450Zones() {
    const ld50 = state.ld2450;
    const ex = ld50.exclusionZone;
    const exMinX = Math.min(ex.x1, ex.x2);
    const exMaxX = Math.max(ex.x1, ex.x2);
    const exMinY = Math.min(ex.y1, ex.y2);
    const exMaxY = Math.max(ex.y1, ex.y2);

    const counts = [0, 0, 0];
    const excluded = [false, false, false];

    for (let i = 0; i < ld50.targets.length; i++) {
      const t = ld50.targets[i];
      if (!t.active) continue;
      if (ex.enabled && t.xMm >= exMinX && t.xMm <= exMaxX && t.yMm >= exMinY && t.yMm <= exMaxY) {
        excluded[i] = true;
        continue;
      }
      for (let z = 0; z < ld50.zones.length; z++) {
        const zone = ld50.zones[z];
        if (!zone.enabled) continue;
        const zx1 = Math.min(zone.x1, zone.x2);
        const zx2 = Math.max(zone.x1, zone.x2);
        const zy1 = Math.min(zone.y1, zone.y2);
        const zy2 = Math.max(zone.y1, zone.y2);
        if (t.xMm >= zx1 && t.xMm <= zx2 && t.yMm >= zy1 && t.yMm <= zy2) {
          counts[z]++;
        }
      }
    }

    const changed =
      counts.join(',') !== ld50.zoneCounts.join(',') ||
      excluded.join(',') !== ld50.targetExcluded.join(',');
    ld50.zoneCounts = counts;
    ld50.targetExcluded = excluded;
    if (changed && state.mode === 'ld2450') {
      renderZonesPanel();
    }
  }

  // --- Auto-Calibrate Empty Room (5s) Wizard ---
  function startCalibration() {
    if (state.mode !== 'ld2410') {
      setMode('ld2410');
    }
    if (state.calibration.active) {
      cancelCalibration();
      return;
    }

    const cal = state.calibration;
    cal.active = true;
    const live = state.source === 'webserial';
    cal.runMs = live ? cal.liveDurationMs : cal.durationMs;
    cal.startedAt = performance.now() + (live ? cal.liveDelayMs : 0);
    cal.samples = 0;
    cal.prevPresent = state.sim.person.present;
    cal.peakMove = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    cal.peakStill = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    cal.hasPeaks = true;

    // Step simulated person out of the room so we sample pure ambient/fan/pet noise floor
    if (state.source === 'simulator') {
      state.sim.person.present = false;
      updatePostureButtons();
    }

    el.btnAutoCalib.classList.add('running');
    el.btnAutoCalib.textContent = 'Cancel Calibration...';
    el.noticeStrip.classList.add('calibrating');
    el.calibWrap.style.display = 'flex';
    el.noticeText.innerHTML =
      (live
        ? '<strong>Leave the room now.</strong> Measuring starts in ' + cal.liveDelayMs / 1000 + ' s and takes ' + cal.runMs / 1000 + ' s. '
        : '<strong>Auto-Calibrating Empty Room (5s)...</strong> ') + 'Recording peak noise floor across g0–g8 (safety margin +' + state.calibMargin + ').';
  }

  function cancelCalibration() {
    const cal = state.calibration;
    cal.active = false;
    if (state.source === 'simulator') {
      state.sim.person.present = cal.prevPresent;
      updatePostureButtons();
    }
    el.btnAutoCalib.classList.remove('running');
    el.btnAutoCalib.textContent = 'Auto-Calibrate Empty Room';
    el.noticeStrip.classList.remove('calibrating');
    el.calibWrap.style.display = 'none';
    el.noticeText.textContent = 'Calibration cancelled.';
  }

  function stepCalibration(now) {
    const cal = state.calibration;
    if (!cal.active) return;

    const elapsed = now - cal.startedAt;
    if (elapsed < 0) {
      el.calibFill.style.width = '0%';
      el.calibTimer.textContent = 'starts in ' + Math.ceil(-elapsed / 1000) + 's';
      return;
    }
    const pct = Math.min(100, (elapsed / cal.runMs) * 100);
    const remSec = Math.max(0, (cal.runMs - elapsed) / 1000);
    el.calibFill.style.width = pct.toFixed(1) + '%';
    el.calibTimer.textContent = remSec.toFixed(1) + 's';
    syncThresholdHandles();

    if (elapsed >= cal.runMs) {
      finishCalibration();
    }
  }

  function finishCalibration() {
    const cal = state.calibration;
    // The LD2410 reports about 10 times a second; require half of that from a real sensor.
    const minSamples = state.source === 'webserial' ? (cal.runMs / 1000) * 5 : 1;
    if (cal.samples < minSamples) {
      cancelCalibration();
      el.noticeText.textContent = 'Calibration failed: only ' + cal.samples +
        ' engineering frames arrived. Thresholds were not changed. Check wiring, baud rate and engineering mode.';
      return;
    }
    cal.active = false;
    const margin = state.calibMargin;

    for (let g = 0; g < 9; g++) {
      const mThr = Math.max(15, Math.min(100, Math.round(cal.peakMove[g] + margin)));
      let sThr = Math.max(15, Math.min(100, Math.round(cal.peakStill[g] + margin)));
      // The LD2410 protocol lists still sensitivity of g0/g1 as "cannot be set"; keep the exported 100
      if (g <= 1) sThr = Math.max(sThr, 100);
      state.ld2410.moveThresholds[g] = mThr;
      state.ld2410.stillThresholds[g] = sThr;
    }

    // A raised gate no longer sees weak signals: say so instead of promising silence.
    const loud = [];
    for (let g = 0; g < 9; g++) {
      if (state.ld2410.moveThresholds[g] >= 60 || (g > 1 && state.ld2410.stillThresholds[g] >= 60)) loud.push('g' + g);
    }

    if (state.source === 'simulator') {
      state.sim.person.present = cal.prevPresent;
      if (state.sim.person.posture === 'absent') {
        state.sim.person.posture = 'walking';
      }
      updatePostureButtons();
    }

    el.btnAutoCalib.classList.remove('running');
    el.btnAutoCalib.textContent = 'Auto-Calibrate Empty Room';
    el.noticeStrip.classList.remove('calibrating');
    el.calibWrap.style.display = 'none';
    el.noticeText.innerHTML =
      '<strong>Calibration complete!</strong> All 9 gates snapped +' + margin + ' above the highest value measured in ' + cal.runMs / 1000 + ' s.' +
      (loud.length
        ? ' <strong>' + loud.join(', ') + ' measured high:</strong> a fan, or somebody moved. People are harder to detect there; repeat the measurement to compare.'
        : ' Ready to copy ESPHome YAML.');

    syncThresholdHandles();
    refreshYamlOutput();
    showToast('Calibrated 9/9 gates (+' + margin + ' margin above noise floor)');
  }

  // --- UI Refreshers ---
  function updateEqualizerBars() {
    if (state.mode !== 'ld2410') return;
    const ld = state.ld2410;
    let falseCount = 0;

    for (let g = 0; g < 9; g++) {
      const d = eqDom[g];
      const mE = ld.movingGateEnergies[g];
      const sE = ld.stillGateEnergies[g];
      const mTrig = mE >= ld.moveThresholds[g] && g <= ld.maxMoveGate;
      const sTrig = sE >= ld.stillThresholds[g] && g <= ld.maxStillGate;
      const isFalse = state.source === 'simulator' && ld.gateFalseTrigger[g];
      if (isFalse) falseCount++;

      d.moveBar.style.height = mE + '%';
      d.stillBar.style.height = sE + '%';

      if (isFalse) {
        d.status.className = 'gate-status false-trig';
        d.status.textContent = 'FALSE';
      } else if (mTrig) {
        d.status.className = 'gate-status trig';
        d.status.textContent = 'MOVE';
      } else if (sTrig) {
        d.status.className = 'gate-status still-trig';
        d.status.textContent = 'STILL';
      } else {
        d.status.className = 'gate-status';
        d.status.textContent = 'QUIET';
      }
    }

    // Update Radar HUD
    if (ld.hasMovingTarget && ld.hasStillTarget) {
      el.hudState.textContent = 'STATE: MOVING + STILL';
      el.hudState.className = 'hud-pill state-moving';
    } else if (ld.hasMovingTarget) {
      el.hudState.textContent = 'STATE: MOVING';
      el.hudState.className = 'hud-pill state-moving';
    } else if (ld.hasStillTarget) {
      el.hudState.textContent = 'STATE: STILL';
      el.hudState.className = 'hud-pill state-still';
    } else {
      el.hudState.textContent = 'STATE: CLEAR (NO TARGET)';
      el.hudState.className = 'hud-pill';
    }

    const detGate = Math.min(8, Math.floor(ld.detectionDistanceM / GATE_STEP_M));
    el.hudDist.textContent = ld.hasTarget
      ? ('DETECT: ' + ld.detectionDistanceM.toFixed(2) + 'm (g' + detGate + ')')
      : 'DETECT: —';

    if (falseCount > 0) {
      el.hudFalse.style.display = 'inline-flex';
      el.hudFalse.className = 'hud-pill state-false';
      el.hudFalse.textContent = 'FALSE TRIGGERS: ' + falseCount + ' gate' + (falseCount > 1 ? 's' : '');
    } else {
      el.hudFalse.style.display = 'inline-flex';
      el.hudFalse.className = 'hud-pill state-still';
      el.hudFalse.textContent = state.source === 'webserial' ? 'LIVE SENSOR' : 'NOISE FLOOR: CLEAN';
    }
  }

  function updateLD2450Hud() {
    if (state.mode !== 'ld2450') return;
    const active = state.ld2450.targets.filter(function (t, idx) {
      return t.active && !state.ld2450.targetExcluded[idx];
    }).length;
    const masked = state.ld2450.targetExcluded.filter(Boolean).length;
    const totalZoneHits = state.ld2450.zoneCounts.reduce(function (a, b) { return a + b; }, 0);

    el.hudState.textContent = 'ACTIVE TARGETS: ' + active + ' / 3';
    el.hudState.className = active > 0 ? 'hud-pill state-moving' : 'hud-pill';
    el.hudDist.textContent = 'IN ZONES: ' + totalZoneHits;
    el.hudFalse.style.display = 'inline-flex';
    el.hudFalse.className = masked > 0 ? 'hud-pill state-still' : 'hud-pill';
    el.hudFalse.textContent = 'EXCLUDED: ' + masked;
  }

  function updateProtoFooter() {
    const parser = state.source === 'webserial'
      ? (state.mode === 'ld2450' ? serial.ld2450Parser : serial.ld2410Parser)
      : (state.mode === 'ld2450' ? simLd2450Parser : simLd2410Parser);
    const label = state.mode === 'ld2410' ? 'LD2410 Engineering Frame' : 'LD2450 3-Target Frame';
    el.protoStats.textContent =
      label + ' • Parsed: ' + parser.stats.framesParsed + ' • Dropped: ' + parser.stats.framesDropped;
    if (el.protoRate) {
      el.protoRate.textContent = state.baudRate + ' bps (8N1)';
    }
    el.protoHex.textContent = state.lastRawHex || 'Waiting for frames...';

    if (state.viewTab === 'frames') {
      el.codeViewer.textContent = state.frameLog.join('\n') || 'Waiting for binary frames...';
    }
  }

  // --- YAML Generation & Diff ---
  function getCurrentYaml() {
    if (state.mode === 'ld2410') {
      return Exporter.generateLD2410Yaml({
        deviceName: state.deviceName,
        boardKey: state.boardKey,
        baudRate: state.baudRate,
        timeoutSec: state.ld2410.timeoutSec,
        maxMoveGate: state.ld2410.maxMoveGate,
        maxStillGate: state.ld2410.maxStillGate,
        includeGateSensors: state.includeGateSensors,
        moveThresholds: state.ld2410.moveThresholds,
        stillThresholds: state.ld2410.stillThresholds,
      });
    }
    return Exporter.generateLD2450Yaml({
      deviceName: state.deviceName,
      boardKey: state.boardKey,
      baudRate: state.baudRate,
      zones: state.ld2450.zones,
      exclusionZone: state.ld2450.exclusionZone,
    });
  }

  function getBaselineYaml() {
    if (state.mode === 'ld2410') {
      return Exporter.generateLD2410Yaml({
        deviceName: state.deviceName,
        boardKey: state.boardKey,
        includeGateSensors: state.includeGateSensors,
      });
    }
    return Exporter.generateLD2450Yaml({
      deviceName: state.deviceName,
      boardKey: state.boardKey,
    });
  }

  function refreshYamlOutput() {
    const curr = getCurrentYaml();
    const base = getBaselineYaml();
    const diff = Exporter.computeLineDiff(base, curr);
    let added = 0;
    let removed = 0;
    for (let i = 0; i < diff.length; i++) {
      if (diff[i].type === 'add') added++;
      else if (diff[i].type === 'del') removed++;
    }
    el.diffBadge.textContent = added === 0 && removed === 0
      ? 'Matches default'
      : ('+' + added + ' / -' + removed + ' vs default');

    if (state.viewTab === 'frames') {
      el.codeViewer.textContent = state.frameLog.join('\n');
      return;
    }

    if (state.viewTab === 'diff') {
      const out = diff.map(function (d) {
        const prefix = d.type === 'add' ? '+ ' : (d.type === 'del' ? '- ' : '  ');
        const cls = d.type === 'add' ? 'diff-add' : (d.type === 'del' ? 'diff-del' : 'diff-same');
        return '<span class="code-line ' + cls + '">' +
          prefix + d.text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') +
          '</span>';
      }).join('');
      el.codeViewer.innerHTML = out;
      return;
    }

    const lines = curr.split('\n');
    el.codeViewer.innerHTML = lines.map(function (ln) {
      return '<span class="code-line">' + Exporter.highlightYamlLine(ln) + '</span>';
    }).join('');
  }

  // --- Mode Switching & Event Wiring ---
  function setMode(mode) {
    state.mode = mode === 'ld2450' ? 'ld2450' : 'ld2410';
    serial.setMode(state.mode);

    const is2410 = state.mode === 'ld2410';
    el.btnMode2410.classList.toggle('active', is2410);
    el.btnMode2450.classList.toggle('active', !is2410);
    el.btnMode2410.setAttribute('aria-selected', String(is2410));
    el.btnMode2450.setAttribute('aria-selected', String(!is2410));

    el.panelEq.style.display = is2410 ? 'flex' : 'none';
    el.panelZones.style.display = is2410 ? 'none' : 'flex';
    el.simBar2410.style.display = is2410 ? 'flex' : 'none';
    el.simBar2450.style.display = is2410 ? 'none' : 'flex';
    el.wrapGateSensors.style.display = is2410 ? 'inline-flex' : 'none';
    el.btnAutoCalib.style.display = is2410 ? 'inline-flex' : 'none';

    if (is2410) {
      el.radarTitle.textContent = 'Polar Radar & Room Field (0–6.75m • ±60° FOV • 0.75m Gates)';
      el.radarSubtitle.textContent = 'Drag virtual person • Red rings = noise false-trigger';
      el.hudHint.textContent = 'Drag person inside/outside ±60° FOV';
    } else {
      el.radarTitle.textContent = 'LD2450 Multi-Zone Polar Grid (3 Simultaneous Targets + Exclusion Zone)';
      el.radarSubtitle.textContent = 'Drag zones, corner handles, or T1–T3 targets';
      el.hudHint.textContent = 'Blue/Green/Violet = Detection Zones • Red hatched = Exclusion Zone (masks fan/doorway)';
      evaluateLD2450Zones();
      renderZonesPanel();
    }

    setTimeout(function () { radar.resize(); }, 20);
    refreshYamlOutput();
  }

  function updatePostureButtons() {
    const activePosture = !state.sim.person.present ? 'absent' : state.sim.person.posture;
    el.simBar2410.querySelectorAll('[data-posture]').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.posture === activePosture);
    });
  }

  function bindControls() {
    el.btnMode2410.addEventListener('click', function () { setMode('ld2410'); });
    el.btnMode2450.addEventListener('click', function () { setMode('ld2450'); });

    el.btnWebSerial.addEventListener('click', function () {
      if (serial.connected) {
        serial.disconnect();
      } else {
        serial.connect(state.baudRate);
      }
    });

    el.btnAutoCalib.addEventListener('click', startCalibration);

    el.simBar2410.querySelectorAll('[data-posture]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const posture = btn.dataset.posture;
        if (posture === 'absent') {
          state.sim.person.present = false;
          state.sim.person.posture = 'absent';
        } else {
          state.sim.person.present = true;
          state.sim.person.posture = posture;
        }
        updatePostureButtons();
      });
    });

    el.toggleFan.addEventListener('click', function () {
      state.sim.fanNoise = !state.sim.fanNoise;
      el.toggleFan.classList.toggle('on-orange', state.sim.fanNoise);
    });

    el.togglePet.addEventListener('click', function () {
      state.sim.petNoise = !state.sim.petNoise;
      el.togglePet.classList.toggle('on-emerald', state.sim.petNoise);
    });

    el.toggleAutoWalk.addEventListener('click', function () {
      state.sim.autoWalk = !state.sim.autoWalk;
      if (state.sim.autoWalk) {
        state.sim.person.present = true;
        state.sim.person.posture = 'walking';
        updatePostureButtons();
      }
      el.toggleAutoWalk.classList.toggle('on-blue', state.sim.autoWalk);
    });

    el.marginSlider.addEventListener('input', function () {
      state.calibMargin = Number(el.marginSlider.value);
      el.marginValue.textContent = '+' + state.calibMargin;
    });

    el.simBar2450.querySelectorAll('[data-tidx]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const idx = Number(btn.dataset.tidx);
        state.ld2450.targets[idx].active = !state.ld2450.targets[idx].active;
        btn.classList.toggle('on-blue', state.ld2450.targets[idx].active);
        evaluateLD2450Zones();
      });
    });

    el.btnPresetFactory.addEventListener('click', function () {
      state.ld2410.moveThresholds = FACTORY_MOVE_THR.slice();
      state.ld2410.stillThresholds = FACTORY_STILL_THR.slice();
      state.calibration.hasPeaks = false;
      syncThresholdHandles();
      refreshYamlOutput();
      showToast('Restored LD2410 factory default thresholds');
    });

    el.btnPresetBedroom.addEventListener('click', function () {
      state.ld2410.moveThresholds = [50, 45, 35, 35, 30, 30, 35, 45, 60];
      state.ld2410.stillThresholds = [100, 100, 35, 35, 30, 30, 35, 45, 60];
      syncThresholdHandles();
      refreshYamlOutput();
      showToast('Applied Quiet Bedroom preset');
    });

    el.btnResetZones.addEventListener('click', function () {
      state.ld2450.zones = deepClone(Exporter.DEFAULT_LD2450_CONFIG.zones);
      state.ld2450.exclusionZone = deepClone(Exporter.DEFAULT_LD2450_CONFIG.exclusionZone);
      evaluateLD2450Zones();
      renderZonesPanel();
      refreshYamlOutput();
      showToast('Reset LD2450 zones to default');
    });

    el.deviceName.addEventListener('input', function () {
      state.deviceName = el.deviceName.value;
      refreshYamlOutput();
    });

    el.boardSelect.addEventListener('change', function () {
      state.boardKey = el.boardSelect.value;
      refreshYamlOutput();
    });

    if (el.baudSelect) {
      el.baudSelect.addEventListener('change', function () {
        state.baudRate = Exporter.sanitizeBaudRate(el.baudSelect.value);
        if (el.protoRate) {
          el.protoRate.textContent = state.baudRate + ' bps (8N1)';
        }
        if (Proto.WebSerialConnector.isSupported()) {
          el.btnWebSerial.title =
            'Connect real HLK-LD2410 or HLK-LD2450 over USB-UART (' + state.baudRate + ' bps)';
        }
        refreshYamlOutput();
      });
    }

    el.chkGateSensors.addEventListener('change', function () {
      state.includeGateSensors = el.chkGateSensors.checked;
      refreshYamlOutput();
    });

    function setTab(tab) {
      state.viewTab = tab;
      el.tabYaml.classList.toggle('active', tab === 'yaml');
      el.tabDiff.classList.toggle('active', tab === 'diff');
      el.tabFrames.classList.toggle('active', tab === 'frames');
      refreshYamlOutput();
    }
    el.tabYaml.addEventListener('click', function () { setTab('yaml'); });
    el.tabDiff.addEventListener('click', function () { setTab('diff'); });
    el.tabFrames.addEventListener('click', function () { setTab('frames'); });

    el.btnCopyYaml.addEventListener('click', async function () {
      const yaml = getCurrentYaml();
      try {
        await navigator.clipboard.writeText(yaml);
        showToast('ESPHome YAML copied to clipboard!');
      } catch (_) {
        const ta = document.createElement('textarea');
        ta.value = yaml;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast('ESPHome YAML copied to clipboard!');
      }
    });

    el.btnDownloadYaml.addEventListener('click', function () {
      const yaml = getCurrentYaml();
      const slug = Exporter.sanitizeSlug(state.deviceName);
      const fname = slug + '_' + state.mode + '.yaml';
      const blob = new Blob([yaml], { type: 'text/yaml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Downloaded ' + fname);
    });
  }

  // --- Init & 60 FPS Main Loop ---
  buildEqualizer();
  bindControls();

  const radar = new RadarCanvas(el.radarCanvas, state, {
    onSimChanged: function () {
      updatePostureButtons();
      el.toggleAutoWalk.classList.toggle('on-blue', state.sim.autoWalk);
    },
    onZonesChanged: function () {
      evaluateLD2450Zones();
      renderZonesPanel();
      refreshYamlOutput();
    },
  });

  window.addEventListener('resize', function () {
    radar.resize();
  });

  // Expose state handle for inspection/testing without polluting user UI
  window.__MMWAVE_STUDIO__ = {
    state: state,
    setMode: setMode,
    startCalibration: startCalibration,
    getCurrentYaml: getCurrentYaml,
  };

  refreshYamlOutput();

  let lastSimTick = 0;
  let fpsFrames = 0;
  let fpsLastCheck = performance.now();

  function tick(now) {
    // Emit simulated binary frames at ~12 Hz (realistic LD2410 UART cadence is 10 Hz)
    if (state.source === 'simulator' && now - lastSimTick >= 80) {
      lastSimTick = now;
      stepSimulator(now);
      updateEqualizerBars();
      updateLD2450Hud();
      updateProtoFooter();
    } else if (state.source === 'webserial') {
      updateEqualizerBars();
      updateLD2450Hud();
      updateProtoFooter();
    }

    stepCalibration(now);
    radar.render(now);

    fpsFrames++;
    if (now - fpsLastCheck >= 600) {
      state.fps = Math.round((fpsFrames * 1000) / (now - fpsLastCheck));
      el.hudFps.textContent = state.fps + ' FPS';
      fpsFrames = 0;
      fpsLastCheck = now;
    }

    requestAnimationFrame(tick);
  }

  // Run one initial simulator step immediately so first frame already has real parsed data
  stepSimulator(performance.now());
  updateEqualizerBars();
  updateProtoFooter();
  requestAnimationFrame(tick);
})();
