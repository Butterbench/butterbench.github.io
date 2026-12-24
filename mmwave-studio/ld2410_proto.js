/**
 * ld2410_proto.js — Hi-Link HLK-LD2410 & HLK-LD2450 Binary UART Protocol Parser
 * Pure zero-dependency UMD module (works in browser window.MMWaveProto and Node.js).
 *
 * Real LD2410 Data Frame Format (256000 bps, 8N1):
 *   Header:  F4 F3 F2 F1 (4 bytes)
 *   Length:  uint16 LE   (2 bytes) — byte length of intra-frame data
 *   Payload:
 *     [0]    Data Type:  0x01 = Engineering Mode, 0x02 = Normal Target Mode
 *     [1]    Head Check: 0xAA
 *     [2]    Target State: 0x00=None, 0x01=Moving, 0x02=Static, 0x03=Moving+Static
 *     [3..4] Moving Target Distance (uint16 LE, cm)
 *     [5]    Moving Target Energy (0..100)
 *     [6..7] Static Target Distance (uint16 LE, cm)
 *     [8]    Static Target Energy (0..100)
 *     [9..10] Detection Distance (uint16 LE, cm)
 *     --- Engineering Mode (0x01) extra fields ---
 *     [11]   Max Moving Distance Gate N_m (typically 8 -> gates g0..g8)
 *     [12]   Max Static Distance Gate N_s (typically 8 -> gates g0..g8)
 *     [13 .. 13+N_m] Moving Gate Energies g0..gN_m (0..100)
 *     [14+N_m .. 14+N_m+N_s] Static Gate Energies g0..gN_s (0..100)
 *     [optional 2 bytes on LD2410B/C] Light sensor (0..255), OUT pin state (0/1)
 *     --- Intra-frame tail ---
 *     [-2]   0x55
 *     [-1]   0x00
 *   Footer:  F8 F7 F6 F5 (4 bytes)
 *
 * Real LD2450 Data Frame Format (256000 bps, 8N1, 30 bytes fixed):
 *   Header:  AA FF 03 00 (4 bytes)
 *   3 targets × 8 bytes (24 bytes):
 *     X (int16 sign-mag mm), Y (int16 sign-mag mm), Speed (int16 sign-mag cm/s), Resolution (uint16 LE mm)
 *   Footer:  55 CC (2 bytes)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MMWaveProto = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LD2410_DATA_HEADER = [0xF4, 0xF3, 0xF2, 0xF1];
  const LD2410_DATA_FOOTER = [0xF8, 0xF7, 0xF6, 0xF5];
  const LD2410_CMD_HEADER  = [0xFD, 0xFC, 0xFB, 0xFA];
  const LD2410_CMD_FOOTER  = [0x04, 0x03, 0x02, 0x01];

  const LD2410_GATE_COUNT = 9; // g0..g8

  const LD2450_HEADER = [0xAA, 0xFF, 0x03, 0x00];
  const LD2450_FOOTER = [0x55, 0xCC];
  const LD2450_FRAME_LEN = 30;

  const TARGET_STATES = {
    0x00: 'none',
    0x01: 'moving',
    0x02: 'still',
    0x03: 'moving_and_still',
    // Module's own background correction (firmware V2.44+); no target information
    0x04: 'calibrating',
    0x05: 'calibration_ok',
    0x06: 'calibration_failed',
  };

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function bytesToHex(bytes, maxLen) {
    const arr = Array.from(bytes);
    const limit = typeof maxLen === 'number' ? Math.min(arr.length, maxLen) : arr.length;
    let out = '';
    for (let i = 0; i < limit; i++) {
      if (i > 0) out += ' ';
      out += arr[i].toString(16).toUpperCase().padStart(2, '0');
    }
    if (limit < arr.length) out += ' ...';
    return out;
  }

  /**
   * Build a valid LD2410 command frame: FD FC FB FA <len_lo> <len_hi> <cmd_lo> <cmd_hi> <value...> 04 03 02 01
   */
  function buildLD2410Command(cmdWord, payloadBytes) {
    const payload = payloadBytes || [];
    const intraLen = 2 + payload.length;
    const frame = new Uint8Array(4 + 2 + intraLen + 4);
    frame.set(LD2410_CMD_HEADER, 0);
    frame[4] = intraLen & 0xFF;
    frame[5] = (intraLen >> 8) & 0xFF;
    frame[6] = cmdWord & 0xFF;
    frame[7] = (cmdWord >> 8) & 0xFF;
    for (let i = 0; i < payload.length; i++) {
      frame[8 + i] = payload[i] & 0xFF;
    }
    frame.set(LD2410_CMD_FOOTER, 8 + payload.length);
    return frame;
  }

  function buildLD2410EnableConfigCmd() {
    return buildLD2410Command(0x00FF, [0x01, 0x00]);
  }

  function buildLD2410EndConfigCmd() {
    return buildLD2410Command(0x00FE, []);
  }

  function buildLD2410EnableEngineeringCmd() {
    return buildLD2410Command(0x0062, []);
  }

  function buildLD2410DisableEngineeringCmd() {
    return buildLD2410Command(0x0063, []);
  }

  /**
   * Build a valid LD2410 normal target data frame (dataType = 0x02).
   */
  function buildLD2410NormalFrame(opts) {
    const state = (opts.targetState !== undefined ? opts.targetState : 0x00) & 0xFF;
    const moveDist = clamp(Math.round(opts.movingDistanceCm || 0), 0, 65535);
    const moveEnergy = clamp(Math.round(opts.movingEnergy || 0), 0, 100);
    const stillDist = clamp(Math.round(opts.stillDistanceCm || 0), 0, 65535);
    const stillEnergy = clamp(Math.round(opts.stillEnergy || 0), 0, 100);
    const detectDist = clamp(Math.round(opts.detectionDistanceCm || 0), 0, 65535);

    const payload = new Uint8Array(13);
    payload[0] = 0x02; // Normal mode
    payload[1] = 0xAA; // Head check
    payload[2] = state;
    payload[3] = moveDist & 0xFF;
    payload[4] = (moveDist >> 8) & 0xFF;
    payload[5] = moveEnergy;
    payload[6] = stillDist & 0xFF;
    payload[7] = (stillDist >> 8) & 0xFF;
    payload[8] = stillEnergy;
    payload[9] = detectDist & 0xFF;
    payload[10] = (detectDist >> 8) & 0xFF;
    payload[11] = 0x55;
    payload[12] = 0x00;

    const frame = new Uint8Array(4 + 2 + payload.length + 4);
    frame.set(LD2410_DATA_HEADER, 0);
    frame[4] = payload.length & 0xFF;
    frame[5] = (payload.length >> 8) & 0xFF;
    frame.set(payload, 6);
    frame.set(LD2410_DATA_FOOTER, 6 + payload.length);
    return frame;
  }

  /**
   * Build a valid LD2410 engineering mode data frame (dataType = 0x01).
   */
  function buildLD2410EngineeringFrame(opts) {
    const state = (opts.targetState !== undefined ? opts.targetState : 0x00) & 0xFF;
    const moveDist = clamp(Math.round(opts.movingDistanceCm || 0), 0, 65535);
    const moveEnergy = clamp(Math.round(opts.movingEnergy || 0), 0, 100);
    const stillDist = clamp(Math.round(opts.stillDistanceCm || 0), 0, 65535);
    const stillEnergy = clamp(Math.round(opts.stillEnergy || 0), 0, 100);
    const detectDist = clamp(Math.round(opts.detectionDistanceCm || 0), 0, 65535);

    const moveGates = opts.movingGateEnergies || [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const stillGates = opts.stillGateEnergies || [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const maxMoveGate = Math.max(0, moveGates.length - 1);
    const maxStillGate = Math.max(0, stillGates.length - 1);
    const includeAux = opts.lightSensor !== undefined || opts.outPinState !== undefined;
    const auxLen = includeAux ? 2 : 0;

    const payloadLen = 11 + 2 + moveGates.length + stillGates.length + auxLen + 2;
    const payload = new Uint8Array(payloadLen);
    let idx = 0;
    payload[idx++] = 0x01; // Engineering mode
    payload[idx++] = 0xAA;
    payload[idx++] = state;
    payload[idx++] = moveDist & 0xFF;
    payload[idx++] = (moveDist >> 8) & 0xFF;
    payload[idx++] = moveEnergy;
    payload[idx++] = stillDist & 0xFF;
    payload[idx++] = (stillDist >> 8) & 0xFF;
    payload[idx++] = stillEnergy;
    payload[idx++] = detectDist & 0xFF;
    payload[idx++] = (detectDist >> 8) & 0xFF;
    payload[idx++] = maxMoveGate;
    payload[idx++] = maxStillGate;
    for (let i = 0; i < moveGates.length; i++) {
      payload[idx++] = clamp(Math.round(moveGates[i]), 0, 100);
    }
    for (let i = 0; i < stillGates.length; i++) {
      payload[idx++] = clamp(Math.round(stillGates[i]), 0, 100);
    }
    if (includeAux) {
      payload[idx++] = clamp(Math.round(opts.lightSensor || 0), 0, 255);
      payload[idx++] = opts.outPinState ? 1 : 0;
    }
    payload[idx++] = 0x55;
    payload[idx++] = 0x00;

    const frame = new Uint8Array(4 + 2 + payload.length + 4);
    frame.set(LD2410_DATA_HEADER, 0);
    frame[4] = payload.length & 0xFF;
    frame[5] = (payload.length >> 8) & 0xFF;
    frame.set(payload, 6);
    frame.set(LD2410_DATA_FOOTER, 6 + payload.length);
    return frame;
  }

  /**
   * Parse a single validated LD2410 intra-frame payload (bytes between length and footer).
   * Returns parsed object or null if invalid.
   */
  function parseLD2410Payload(payload, rawFrame) {
    if (!payload || payload.length < 13) return null;
    const dataType = payload[0];
    if (dataType !== 0x01 && dataType !== 0x02) return null;
    if (payload[1] !== 0xAA) return null;
    if (payload[payload.length - 2] !== 0x55 || payload[payload.length - 1] !== 0x00) {
      return null;
    }

    const targetStateCode = payload[2];
    if (targetStateCode > 0x06) return null;
    const targetBits = targetStateCode <= 0x03 ? targetStateCode : 0;

    const movingDistanceCm = payload[3] | (payload[4] << 8);
    const movingEnergy = payload[5];
    const stillDistanceCm = payload[6] | (payload[7] << 8);
    const stillEnergy = payload[8];
    const detectionDistanceCm = payload[9] | (payload[10] << 8);

    const parsed = {
      protocol: 'ld2410',
      mode: dataType === 0x01 ? 'engineering' : 'normal',
      dataType: dataType,
      targetStateCode: targetStateCode,
      targetState: TARGET_STATES[targetStateCode] || 'none',
      hasTarget: targetBits !== 0,
      hasMovingTarget: (targetBits & 0x01) !== 0,
      hasStillTarget: (targetBits & 0x02) !== 0,
      movingDistanceCm: movingDistanceCm,
      movingDistanceM: movingDistanceCm / 100,
      movingEnergy: movingEnergy,
      stillDistanceCm: stillDistanceCm,
      stillDistanceM: stillDistanceCm / 100,
      stillEnergy: stillEnergy,
      detectionDistanceCm: detectionDistanceCm,
      detectionDistanceM: detectionDistanceCm / 100,
      maxMoveGate: 8,
      maxStillGate: 8,
      movingGateEnergies: null,
      stillGateEnergies: null,
      lightSensor: null,
      outPinState: null,
      rawHex: rawFrame ? bytesToHex(rawFrame) : '',
    };

    if (dataType === 0x02) {
      if (payload.length !== 13) return null;
      return parsed;
    }

    // Engineering mode (0x01)
    if (payload.length < 15) return null;
    const maxMoveGate = payload[11];
    const maxStillGate = payload[12];
    if (maxMoveGate > 15 || maxStillGate > 15) return null;

    // The energy block has a fixed 9 + 9 bytes, also when lower maximum gates are configured
    // (ESPHome ld2410.cpp reads it at fixed offsets). Only a shorter frame is read as N + 1 bytes.
    const fixedLayout = payload.length >= 13 + 2 * LD2410_GATE_COUNT + 2 && maxMoveGate <= 8 && maxStillGate <= 8;
    const moveCount = fixedLayout ? LD2410_GATE_COUNT : maxMoveGate + 1;
    const stillCount = fixedLayout ? LD2410_GATE_COUNT : maxStillGate + 1;
    const minNeeded = 13 + moveCount + stillCount + 2;
    if (payload.length < minNeeded) return null;

    const movingGateEnergies = new Array(moveCount);
    let offset = 13;
    for (let i = 0; i < moveCount; i++) {
      movingGateEnergies[i] = payload[offset++];
    }
    const stillGateEnergies = new Array(stillCount);
    for (let i = 0; i < stillCount; i++) {
      stillGateEnergies[i] = payload[offset++];
    }

    // Optional LD2410B/C light sensor + OUT pin bytes before 0x55 0x00
    const remainingBeforeTail = (payload.length - 2) - offset;
    if (remainingBeforeTail >= 2) {
      parsed.lightSensor = payload[offset];
      parsed.outPinState = payload[offset + 1] !== 0;
    }

    parsed.maxMoveGate = maxMoveGate;
    parsed.maxStillGate = maxStillGate;
    parsed.movingGateEnergies = movingGateEnergies;
    parsed.stillGateEnergies = stillGateEnergies;
    return parsed;
  }

  /**
   * Stateful stream parser for LD2410 binary frames.
   * Handles arbitrary chunk splits, leading garbage, corrupted payloads, and back-to-back frames.
   */
  class LD2410StreamParser {
    constructor() {
      this._buf = [];
      this.stats = {
        bytesReceived: 0,
        framesParsed: 0,
        framesDropped: 0,
      };
    }

    reset() {
      this._buf = [];
    }

    push(chunk) {
      if (!chunk || chunk.length === 0) return [];
      for (let i = 0; i < chunk.length; i++) {
        this._buf.push(chunk[i] & 0xFF);
      }
      this.stats.bytesReceived += chunk.length;
      const frames = [];

      // Prevent unbounded growth on total noise
      if (this._buf.length > 4096) {
        this._buf.splice(0, this._buf.length - 1024);
      }

      while (this._buf.length >= 10) {
        // Locate F4 F3 F2 F1 header
        const headerIdx = this._findHeader();
        if (headerIdx === -1) {
          // Keep last 3 bytes in case header spans chunk boundary
          if (this._buf.length > 3) {
            this._buf.splice(0, this._buf.length - 3);
          }
          break;
        }
        if (headerIdx > 0) {
          this._buf.splice(0, headerIdx);
        }

        if (this._buf.length < 6) break;

        const payloadLen = this._buf[4] | (this._buf[5] << 8);
        // Sanity check length (normal=13, engineering=33..45; reject absurd lengths > 128)
        if (payloadLen < 13 || payloadLen > 128) {
          this.stats.framesDropped++;
          this._buf.splice(0, 1); // shift past false header
          continue;
        }

        const totalFrameLen = 4 + 2 + payloadLen + 4;
        if (this._buf.length < totalFrameLen) {
          // Wait for more bytes
          break;
        }

        // Verify footer F8 F7 F6 F5
        const fOff = 6 + payloadLen;
        const footerOk =
          this._buf[fOff] === LD2410_DATA_FOOTER[0] &&
          this._buf[fOff + 1] === LD2410_DATA_FOOTER[1] &&
          this._buf[fOff + 2] === LD2410_DATA_FOOTER[2] &&
          this._buf[fOff + 3] === LD2410_DATA_FOOTER[3];

        if (!footerOk) {
          this.stats.framesDropped++;
          this._buf.splice(0, 1); // resync from next byte
          continue;
        }

        const rawFrame = new Uint8Array(this._buf.slice(0, totalFrameLen));
        const payload = rawFrame.subarray(6, 6 + payloadLen);
        const parsed = parseLD2410Payload(payload, rawFrame);

        if (parsed) {
          this.stats.framesParsed++;
          frames.push(parsed);
          this._buf.splice(0, totalFrameLen);
        } else {
          this.stats.framesDropped++;
          this._buf.splice(0, 1);
        }
      }

      return frames;
    }

    _findHeader() {
      const b = this._buf;
      for (let i = 0; i <= b.length - 4; i++) {
        if (
          b[i] === LD2410_DATA_HEADER[0] &&
          b[i + 1] === LD2410_DATA_HEADER[1] &&
          b[i + 2] === LD2410_DATA_HEADER[2] &&
          b[i + 3] === LD2410_DATA_HEADER[3]
        ) {
          return i;
        }
      }
      return -1;
    }
  }

  /**
   * Stream parser for LD2410 command replies:
   *   FD FC FB FA <len LE> <command> 01 <status LE, 0 = success> <data...> 04 03 02 01
   * Everything else, such as data reports, is skipped.
   */
  class LD2410AckParser {
    constructor() {
      this._buf = [];
    }

    reset() {
      this._buf = [];
    }

    push(chunk) {
      for (let i = 0; i < chunk.length; i++) this._buf.push(chunk[i] & 0xFF);
      const b = this._buf;
      const matches = function (bytes, at) {
        return bytes.every(function (v, i) { return b[at + i] === v; });
      };
      const acks = [];
      let pos = 0;
      while (b.length - pos >= 14) { // the shortest reply
        const len = b[pos + 4] | (b[pos + 5] << 8);
        if (!matches(LD2410_CMD_HEADER, pos) || len < 4 || len > 64) {
          pos++;
          continue;
        }
        if (b.length - pos < len + 10) break; // wait for more bytes
        if (!matches(LD2410_CMD_FOOTER, pos + 6 + len) || b[pos + 7] !== 0x01) {
          pos++;
          continue;
        }
        acks.push({
          command: b[pos + 6],
          ok: b[pos + 8] === 0 && b[pos + 9] === 0,
          data: b.slice(pos + 10, pos + 6 + len),
        });
        pos += len + 10;
      }
      b.splice(0, pos);
      return acks;
    }
  }

  // --- LD2450 Sign-Magnitude Codec & Stream Parser ---

  function encodeLD2450Signed16(val) {
    const clamped = clamp(Math.round(val), -32767, 32767);
    if (clamped === 0) return 0;
    if (clamped > 0) return 0x8000 | clamped;
    return Math.abs(clamped) & 0x7FFF;
  }

  function decodeLD2450Signed16(raw) {
    if (raw === 0) return 0;
    if ((raw & 0x8000) !== 0) {
      return raw & 0x7FFF;
    }
    return -(raw & 0x7FFF);
  }

  function buildLD2450Frame(targets) {
    const frame = new Uint8Array(LD2450_FRAME_LEN);
    frame.set(LD2450_HEADER, 0);
    for (let i = 0; i < 3; i++) {
      const t = targets && targets[i] ? targets[i] : null;
      const off = 4 + i * 8;
      if (t && t.active) {
        const xRaw = encodeLD2450Signed16(t.xMm || 0);
        const yRaw = encodeLD2450Signed16(Math.max(0, t.yMm || 0));
        const sRaw = encodeLD2450Signed16(t.speedCms || 0);
        const res = clamp(Math.round(t.resolutionMm || 360), 0, 65535);
        frame[off] = xRaw & 0xFF;
        frame[off + 1] = (xRaw >> 8) & 0xFF;
        frame[off + 2] = yRaw & 0xFF;
        frame[off + 3] = (yRaw >> 8) & 0xFF;
        frame[off + 4] = sRaw & 0xFF;
        frame[off + 5] = (sRaw >> 8) & 0xFF;
        frame[off + 6] = res & 0xFF;
        frame[off + 7] = (res >> 8) & 0xFF;
      }
    }
    frame.set(LD2450_FOOTER, 28);
    return frame;
  }

  class LD2450StreamParser {
    constructor() {
      this._buf = [];
      this.stats = { bytesReceived: 0, framesParsed: 0, framesDropped: 0 };
    }

    reset() {
      this._buf = [];
    }

    push(chunk) {
      if (!chunk || chunk.length === 0) return [];
      for (let i = 0; i < chunk.length; i++) {
        this._buf.push(chunk[i] & 0xFF);
      }
      this.stats.bytesReceived += chunk.length;
      const frames = [];

      if (this._buf.length > 4096) {
        this._buf.splice(0, this._buf.length - 1024);
      }

      while (this._buf.length >= LD2450_FRAME_LEN) {
        let idx = -1;
        for (let i = 0; i <= this._buf.length - 4; i++) {
          if (
            this._buf[i] === LD2450_HEADER[0] &&
            this._buf[i + 1] === LD2450_HEADER[1] &&
            this._buf[i + 2] === LD2450_HEADER[2] &&
            this._buf[i + 3] === LD2450_HEADER[3]
          ) {
            idx = i;
            break;
          }
        }
        if (idx === -1) {
          this._buf.splice(0, Math.max(0, this._buf.length - 3));
          break;
        }
        if (idx > 0) this._buf.splice(0, idx);
        if (this._buf.length < LD2450_FRAME_LEN) break;

        if (this._buf[28] !== LD2450_FOOTER[0] || this._buf[29] !== LD2450_FOOTER[1]) {
          this.stats.framesDropped++;
          this._buf.splice(0, 1);
          continue;
        }

        const rawFrame = new Uint8Array(this._buf.splice(0, LD2450_FRAME_LEN));
        const targets = [];
        for (let t = 0; t < 3; t++) {
          const off = 4 + t * 8;
          const xRaw = rawFrame[off] | (rawFrame[off + 1] << 8);
          const yRaw = rawFrame[off + 2] | (rawFrame[off + 3] << 8);
          const sRaw = rawFrame[off + 4] | (rawFrame[off + 5] << 8);
          const res = rawFrame[off + 6] | (rawFrame[off + 7] << 8);
          const active = !(xRaw === 0 && yRaw === 0 && sRaw === 0 && res === 0);
          const xMm = decodeLD2450Signed16(xRaw);
          const yMm = decodeLD2450Signed16(yRaw);
          const speedCms = decodeLD2450Signed16(sRaw);
          targets.push({
            id: t + 1,
            active: active,
            xMm: xMm,
            yMm: yMm,
            xM: xMm / 1000,
            yM: yMm / 1000,
            speedCms: speedCms,
            resolutionMm: res,
            distanceM: Math.hypot(xMm, yMm) / 1000,
          });
        }
        this.stats.framesParsed++;
        frames.push({
          protocol: 'ld2450',
          targets: targets,
          activeCount: targets.filter(function (x) { return x.active; }).length,
          rawHex: bytesToHex(rawFrame),
        });
      }
      return frames;
    }
  }

  /**
   * Browser WebSerial connection helper (graceful fallback when navigator.serial is absent).
   */
  class WebSerialConnector {
    constructor(opts) {
      this.onFrame = (opts && opts.onFrame) || function () {};
      this.onStatus = (opts && opts.onStatus) || function () {};
      this.mode = (opts && opts.mode) || 'ld2410';
      this.port = null;
      this.reader = null;
      this.connected = false;
      this._closing = false;
      this._loopDone = null;
      this.ld2410Parser = new LD2410StreamParser();
      this.ld2450Parser = new LD2450StreamParser();
      this.ackParser = new LD2410AckParser();
      this.ackTimeoutMs = (opts && opts.ackTimeoutMs) || 500;
      this.engineeringConfirmed = false; // true once the sensor acknowledged engineering mode
      this._ackWaiter = null;
      this._baudRate = 256000;
    }

    static isSupported() {
      return typeof navigator !== 'undefined' && typeof navigator.serial !== 'undefined';
    }

    setMode(mode) {
      const changed = this.mode !== mode;
      this.mode = mode === 'ld2450' ? 'ld2450' : 'ld2410';
      this.ld2410Parser.reset();
      this.ld2450Parser.reset();
      if (changed && this.connected && !this._ackWaiter) {
        const self = this;
        this._startSensor().catch(function (err) {
          if (self.connected) self.onStatus('connected', 'Port open, but writing failed: ' + (err.message || err));
        });
      }
    }

    /** Switch an LD2410 to engineering mode and report whether the sensor confirmed it. */
    async _startSensor() {
      let msg = 'Port open @ ' + this._baudRate + ' bps';
      if (this.mode === 'ld2410') {
        await this.enableLD2410EngineeringMode();
        msg += this.engineeringConfirmed
          ? ' — LD2410 confirmed engineering mode.'
          : ' — but the LD2410 did not answer. Check the baud rate, that TX and RX are crossed, 5 V supply and the sensor type.';
      } else {
        msg += ' — waiting for LD2450 frames.';
      }
      if (this.connected) this.onStatus('connected', msg);
    }

    async connect(baudRate) {
      if (!WebSerialConnector.isSupported()) {
        this.onStatus('unsupported', 'This browser has no Web Serial. Use desktop Chrome or Edge, over HTTPS or localhost.');
        return false;
      }
      this._closing = false;
      try {
        this.onStatus('connecting', 'Select your LD2410 / LD2450 USB-UART adapter...');
        this.port = await navigator.serial.requestPort();
        this._baudRate = baudRate || 256000;
        await this.port.open({ baudRate: this._baudRate });
        this.connected = true;
        this._loopDone = this._readLoop(); // runs during the handshake, to receive the replies
        await this._startSensor();
        return this.connected; // false when the sensor was unplugged meanwhile
      } catch (err) {
        if (this._closing) return false; // unplugged or disconnected meanwhile, already reported
        await this._shutDown(); // otherwise the next attempt fails with "already open"
        const msg = err && err.name === 'NotFoundError'
          ? 'Port selection cancelled — staying in Simulator mode.'
          : ('WebSerial error: ' + (err && err.message ? err.message : String(err)));
        this.onStatus('disconnected', msg);
        return false;
      }
    }

    /** Returns true only if the sensor acknowledged both commands. */
    async enableLD2410EngineeringMode() {
      this.engineeringConfirmed = false;
      const configOpen = await this._command(0xFF, buildLD2410EnableConfigCmd());
      const enabled = await this._command(0x62, buildLD2410EnableEngineeringCmd());
      await this._command(0xFE, buildLD2410EndConfigCmd()); // always: a sensor left in config mode sends no reports
      this.engineeringConfirmed = configOpen && enabled;
      return this.engineeringConfirmed;
    }

    /** Send one command and wait for its reply. Resolves to false on refusal or timeout. */
    async _command(command, frame) {
      if (!this.port || !this.port.writable) return false;
      const self = this;
      let timer;
      const reply = new Promise(function (resolve) {
        self._ackWaiter = { command: command, resolve: resolve };
        timer = setTimeout(function () { resolve(false); }, self.ackTimeoutMs);
      });
      const writer = this.port.writable.getWriter();
      try {
        await writer.write(frame);
      } catch (err) {
        clearTimeout(timer);
        this._ackWaiter = null;
        throw err;
      } finally {
        writer.releaseLock();
      }
      const ok = await reply;
      clearTimeout(timer);
      this._ackWaiter = null;
      return ok;
    }

    async _readLoop() {
      let lost = null;
      while (this.port && this.port.readable && !this._closing) {
        const stream = this.port.readable;
        this.reader = stream.getReader();
        try {
          while (true) {
            const result = await this.reader.read();
            if (result.done) break;
            if (result.value && result.value.length > 0) this._onBytes(result.value);
          }
        } catch (err) {
          // Framing, parity, break and overrun errors end only this stream: the port then
          // offers a new readable. A lost device leaves port.readable null and ends the loop.
          lost = err;
          this.ld2410Parser.reset();
          this.ld2450Parser.reset();
          this.ackParser.reset();
        } finally {
          this.reader.releaseLock();
          this.reader = null;
        }
        if (this.port && this.port.readable === stream) break; // no new stream: do not spin on this one
      }
      if (!this._closing) {
        this._closing = true;
        await this._closePort();
        this.onStatus('disconnected', 'Serial connection lost' +
          (lost ? ': ' + (lost.message || lost) : '') + ' — Simulator mode active.');
      }
    }

    _onBytes(bytes) {
      if (this.mode === 'ld2410') {
        const waiter = this._ackWaiter;
        this.ackParser.push(bytes).forEach(function (ack) {
          if (waiter && ack.command === waiter.command) waiter.resolve(ack.ok);
        });
      }
      const parser = this.mode === 'ld2450' ? this.ld2450Parser : this.ld2410Parser;
      const frames = parser.push(bytes);
      for (let i = 0; i < frames.length; i++) {
        this.onFrame(frames[i]);
      }
    }

    async _closePort() {
      const port = this.port;
      this.port = null;
      this.connected = false;
      try {
        if (port) await port.close();
      } catch (_) {} // already closed, or the device is gone
    }

    async disconnect() {
      if (this._closing) return;
      await this._shutDown();
      this.onStatus('disconnected', 'Disconnected — Simulator mode active.');
    }

    async _shutDown() {
      this._closing = true;
      try {
        if (this.reader) await this.reader.cancel();
      } catch (_) {}
      await this._loopDone; // the reader lock must be free before the port can close
      await this._closePort();
    }
  }

  return {
    LD2410_DATA_HEADER: LD2410_DATA_HEADER,
    LD2410_DATA_FOOTER: LD2410_DATA_FOOTER,
    LD2410_CMD_HEADER: LD2410_CMD_HEADER,
    LD2410_CMD_FOOTER: LD2410_CMD_FOOTER,
    LD2450_HEADER: LD2450_HEADER,
    LD2450_FOOTER: LD2450_FOOTER,
    TARGET_STATES: TARGET_STATES,
    bytesToHex: bytesToHex,
    buildLD2410Command: buildLD2410Command,
    buildLD2410EnableConfigCmd: buildLD2410EnableConfigCmd,
    buildLD2410EndConfigCmd: buildLD2410EndConfigCmd,
    buildLD2410EnableEngineeringCmd: buildLD2410EnableEngineeringCmd,
    buildLD2410DisableEngineeringCmd: buildLD2410DisableEngineeringCmd,
    buildLD2410NormalFrame: buildLD2410NormalFrame,
    buildLD2410EngineeringFrame: buildLD2410EngineeringFrame,
    parseLD2410Payload: parseLD2410Payload,
    LD2410StreamParser: LD2410StreamParser,
    LD2410AckParser: LD2410AckParser,
    encodeLD2450Signed16: encodeLD2450Signed16,
    decodeLD2450Signed16: decodeLD2450Signed16,
    buildLD2450Frame: buildLD2450Frame,
    LD2450StreamParser: LD2450StreamParser,
    WebSerialConnector: WebSerialConnector,
  };
}));
