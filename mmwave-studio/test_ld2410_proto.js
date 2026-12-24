'use strict';
/**
 * Protocol tests for ld2410_proto.js. Run: node --test test_ld2410_proto.js
 *
 * Byte examples are copied from the vendor documents, not produced by the code under test:
 *   [B]  HLK-LD2410B Serial Communication Protocol V1.04
 *   [C]  HLK-LD2410C Serial Communication Protocol V1.00
 *   [50] HLK-LD2450 Instruction Manual, chapter 6
 *   [E]  ESPHome components ld2410 / ld2450 (release branch, 2026.12)
 */
const test = require('node:test');
const assert = require('node:assert');
const P = require('./ld2410_proto.js');

const hex = (s) => Uint8Array.from(s.trim().split(/\s+/).map((b) => parseInt(b, 16)));
const same = (actual, s) => assert.strictEqual(P.bytesToHex(actual), s.trim().replace(/\s+/g, ' '));

// [B] 2.3.2 "Example of reporting data"
const DOC_NORMAL = 'F4 F3 F2 F1 0D 00 02 AA 02 51 00 00 00 00 3B 00 00 55 00 F8 F7 F6 F5';
const DOC_ENGINEERING =
  'F4 F3 F2 F1 23 00 01 AA 03 1E 00 3C 00 00 39 00 00 08 08 ' +
  '3C 22 05 03 03 04 03 06 05 00 00 39 10 13 06 06 08 04 03 05 55 00 F8 F7 F6 F5';
// [50] chapter 6 "Example data"
const DOC_LD2450 =
  'AA FF 03 00 0E 03 B1 86 10 00 40 01 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 55 CC';

test('[B] 2.2.1, 2.2.2, 2.2.5, 2.2.6: configuration and engineering mode commands', () => {
  same(P.buildLD2410EnableConfigCmd(), 'FD FC FB FA 04 00 FF 00 01 00 04 03 02 01');
  same(P.buildLD2410EndConfigCmd(), 'FD FC FB FA 02 00 FE 00 04 03 02 01');
  same(P.buildLD2410EnableEngineeringCmd(), 'FD FC FB FA 02 00 62 00 04 03 02 01');
  same(P.buildLD2410DisableEngineeringCmd(), 'FD FC FB FA 02 00 63 00 04 03 02 01');
});

test('[C] 2.2.3, 2.2.4, 2.2.7: the generic builder frames parameter commands', () => {
  same(P.buildLD2410Command(0x0060, [0, 0, 8, 0, 0, 0, 1, 0, 8, 0, 0, 0, 2, 0, 5, 0, 0, 0]),
    'FD FC FB FA 14 00 60 00 00 00 08 00 00 00 01 00 08 00 00 00 02 00 05 00 00 00 04 03 02 01');
  same(P.buildLD2410Command(0x0061), 'FD FC FB FA 02 00 61 00 04 03 02 01');
  same(P.buildLD2410Command(0x0064, [0, 0, 3, 0, 0, 0, 1, 0, 0x28, 0, 0, 0, 2, 0, 0x28, 0, 0, 0]),
    'FD FC FB FA 14 00 64 00 00 00 03 00 00 00 01 00 28 00 00 00 02 00 28 00 00 00 04 03 02 01');
});

test('[B] 2.3.2: basic report', () => {
  const [f, ...rest] = new P.LD2410StreamParser().push(hex(DOC_NORMAL));
  assert.strictEqual(rest.length, 0);
  assert.strictEqual(f.mode, 'normal');
  assert.strictEqual(f.targetState, 'still');
  assert.strictEqual(f.movingDistanceCm, 0x51);
  assert.strictEqual(f.movingEnergy, 0);
  assert.strictEqual(f.stillDistanceCm, 0);
  assert.strictEqual(f.stillEnergy, 0x3b);
  assert.strictEqual(f.detectionDistanceCm, 0);
});

test('[B] 2.3.2: engineering report', () => {
  const [f] = new P.LD2410StreamParser().push(hex(DOC_ENGINEERING));
  assert.strictEqual(f.mode, 'engineering');
  assert.strictEqual(f.targetState, 'moving_and_still');
  assert.strictEqual(f.movingDistanceCm, 30);
  assert.strictEqual(f.movingEnergy, 60);
  assert.strictEqual(f.stillEnergy, 57);
  assert.deepStrictEqual(f.movingGateEnergies, [0x3c, 0x22, 5, 3, 3, 4, 3, 6, 5]);
  assert.deepStrictEqual(f.stillGateEnergies, [0, 0, 0x39, 0x10, 0x13, 6, 6, 8, 4]);
  assert.strictEqual(f.lightSensor, 3);
});

test('[50] chapter 6: LD2450 example, sign bit set means positive', () => {
  const [f] = new P.LD2450StreamParser().push(hex(DOC_LD2450));
  assert.strictEqual(f.activeCount, 1);
  assert.strictEqual(f.targets[0].xMm, -782);
  assert.strictEqual(f.targets[0].yMm, 1713);
  assert.strictEqual(f.targets[0].speedCms, -16);
  // The manual prints "0x40+0x01*256=360mm"; the arithmetic gives 320.
  assert.strictEqual(f.targets[0].resolutionMm, 320);
});

for (const [name, Parser, doc] of [
  ['LD2410', P.LD2410StreamParser, DOC_ENGINEERING],
  ['LD2450', P.LD2450StreamParser, DOC_LD2450],
]) {
  const frame = hex(doc);
  const count = (...chunks) => {
    const p = new Parser();
    return chunks.reduce((n, c) => n + p.push(Uint8Array.from(c)).length, 0);
  };
  test(name + ' stream: split at every position, byte by byte, two frames in one read', () => {
    for (let i = 1; i < frame.length; i++) {
      assert.strictEqual(count(frame.slice(0, i), frame.slice(i)), 1, 'split at ' + i);
    }
    assert.strictEqual(count(...Array.from(frame, (b) => [b])), 1);
    assert.strictEqual(count([...frame, ...frame]), 2);
  });
  test(name + ' stream: garbage and a partial header before the frame', () => {
    assert.strictEqual(count([0x00, 0xff, 0x55, ...frame.slice(0, 3), ...frame]), 1);
  });
  test(name + ' stream: a frame truncated at any position does not cost the next frame', () => {
    for (let i = 1; i < frame.length; i++) {
      assert.strictEqual(count([...frame.slice(0, i), ...frame, ...frame]), 2, 'cut at ' + i);
    }
  });
  test(name + ' stream: a header inside the data does not split the frame', () => {
    const f = Uint8Array.from(frame);
    f.set(f.slice(0, 4), 19);
    assert.strictEqual(count(f, frame), 2);
  });
}

// [E] ld2410.cpp reads the gate energies at fixed offsets: MOVING_SENSOR_START = 19,
// STILL_SENSOR_START = 28, LIGHT_SENSOR = 37, whatever the configured maximum gates are.
test('[E] engineering report with lower maximum gates keeps the fixed 9 + 9 layout', () => {
  const raw = hex(DOC_ENGINEERING);
  raw[17] = 5; // maximum moving gate
  raw[18] = 4; // maximum static gate
  const [f] = new P.LD2410StreamParser().push(raw);
  assert.strictEqual(f.maxMoveGate, 5);
  assert.strictEqual(f.maxStillGate, 4);
  assert.deepStrictEqual(f.movingGateEnergies, [0x3c, 0x22, 5, 3, 3, 4, 3, 6, 5]);
  assert.deepStrictEqual(f.stillGateEnergies, [0, 0, 0x39, 0x10, 0x13, 6, 6, 8, 4]);
  assert.strictEqual(f.lightSensor, 3);
});

// [E] ld2410.cpp: "While correcting: 0x04 running, 0x05 success, 0x06 failure"
test('[E] background correction states are valid frames without a target', () => {
  const p = new P.LD2410StreamParser();
  for (const [code, name] of [[4, 'calibrating'], [5, 'calibration_ok'], [6, 'calibration_failed']]) {
    const raw = hex(DOC_NORMAL);
    raw[8] = code;
    const [f] = p.push(raw);
    assert.strictEqual(f.targetState, name);
    assert.strictEqual(f.hasTarget || f.hasMovingTarget || f.hasStillTarget, false);
  }
  assert.strictEqual(p.stats.framesDropped, 0);
});

// --- WebSerialConnector against a fake port made of real WHATWG streams ---

const ACK = {
  0xff: 'FD FC FB FA 08 00 FF 01 00 00 01 00 40 00 04 03 02 01',
  0x62: 'FD FC FB FA 04 00 62 01 00 00 04 03 02 01',
  0xfe: 'FD FC FB FA 04 00 FE 01 00 00 04 03 02 01',
};

class FakePort {
  constructor(opts) { this.answers = true; this.isOpen = false; this.sent = []; Object.assign(this, opts); }
  _newReadable() {
    this.readable = new ReadableStream({ start: (c) => { this.ctl = c; } });
  }
  async open() {
    if (this.isOpen) throw new Error('The port is already open.');
    this.isOpen = true;
    this._newReadable();
    this.writable = new WritableStream({
      write: (chunk) => {
        if (this.failWrites) throw new Error('write failed');
        this.sent.push(chunk[6]);
        if (this.answers) this.ctl.enqueue(hex(ACK[chunk[6]]));
      },
    });
  }
  async close() {
    if (this.readable && this.readable.locked) throw new TypeError('readable is locked');
    if (this.writable && this.writable.locked) throw new TypeError('writable is locked');
    this.isOpen = false;
    this.readable = this.writable = null;
  }
  send(s) { this.ctl.enqueue(hex(s)); }
  glitch() { const c = this.ctl; this._newReadable(); c.error(new Error('FramingError')); }
  unplug() { const c = this.ctl; this.readable = this.writable = null; c.error(new Error('The device has been lost.')); }
}

const settle = () => new Promise((r) => setTimeout(r, 20));

function connector(port, mode) {
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true, value: { serial: { requestPort: async () => port } },
  });
  const log = { frames: [], status: [] };
  const c = new P.WebSerialConnector({
    mode, ackTimeoutMs: 40,
    onFrame: (f) => log.frames.push(f),
    onStatus: (s, m) => log.status.push([s, m]),
  });
  log.last = () => log.status[log.status.length - 1];
  return { c, log };
}

test('a framing error on the line does not end the connection', async () => {
  const port = new FakePort();
  const { c, log } = connector(port);
  await c.connect();
  port.glitch();
  await settle();
  port.send(DOC_ENGINEERING);
  await settle();
  assert.strictEqual(c.connected, true);
  assert.strictEqual(log.status.some(([s]) => s === 'disconnected'), false);
  assert.strictEqual(log.frames.length, 1);
  await c.disconnect();
});

test('unplugging mid-frame reports the lost device once', async () => {
  const port = new FakePort();
  const { c, log } = connector(port);
  await c.connect();
  port.ctl.enqueue(hex(DOC_ENGINEERING).slice(0, 20));
  await settle();
  port.unplug();
  await settle();
  assert.strictEqual(c.connected, false);
  const lost = log.status.filter(([s]) => s === 'disconnected');
  assert.strictEqual(lost.length, 1);
  assert.match(lost[0][1], /device has been lost/);
});

test('a failed handshake closes the port again', async () => {
  const port = new FakePort({ failWrites: true });
  const { c, log } = connector(port);
  assert.strictEqual(await c.connect(), false);
  assert.strictEqual(port.isOpen, false);
  assert.strictEqual(log.last()[0], 'disconnected');
});

test('[B] 2.2.1, 2.2.5: ACK frames are parsed, also split and between reports', () => {
  const p = new P.LD2410AckParser();
  const bytes = [
    ...hex(DOC_NORMAL),
    ...hex('FD FC FB FA 08 00 FF 01 00 00 01 00 40 00 04 03 02 01'),
    ...hex('FD FC FB FA 04 00 62 01 00 00 04 03 02 01'),
    ...hex('FD FC FB FA 04 00 64 01 01 00 04 03 02 01'), // status 1: failure
  ];
  const acks = bytes.flatMap((b) => p.push([b]));
  assert.deepStrictEqual(acks.map((a) => [a.command, a.ok]), [[0xff, true], [0x62, true], [0x64, false]]);
  assert.deepStrictEqual(acks[0].data, [0x01, 0x00, 0x40, 0x00]);
});

test('connect confirms engineering mode, disconnect frees the port, reconnect works', async () => {
  const port = new FakePort();
  const { c, log } = connector(port);
  for (let i = 0; i < 2; i++) {
    assert.strictEqual(await c.connect(256000), true);
    assert.strictEqual(c.engineeringConfirmed, true);
    assert.strictEqual(log.last()[0], 'connected');
    port.send(DOC_ENGINEERING);
    await settle();
    await c.disconnect();
    assert.strictEqual(port.isOpen, false);
  }
  assert.deepStrictEqual(port.sent, [0xff, 0x62, 0xfe, 0xff, 0x62, 0xfe]);
  assert.strictEqual(log.frames.length, 2);
});

test('a silent sensor is reported, not announced as a live stream', async () => {
  const { c, log } = connector(new FakePort({ answers: false }));
  assert.strictEqual(await c.connect(9600), true);
  assert.strictEqual(c.engineeringConfirmed, false);
  assert.match(log.last()[1], /did not answer/);
  await c.disconnect();
});

test('switching a live connection to LD2410 enables engineering mode', async () => {
  const port = new FakePort();
  const { c } = connector(port, 'ld2450');
  await c.connect();
  assert.deepStrictEqual(port.sent, []);
  c.setMode('ld2410');
  await settle();
  assert.deepStrictEqual(port.sent, [0xff, 0x62, 0xfe]);
  await c.disconnect();
});

test('a cancelled port picker is reported also after an earlier connection', async () => {
  const { c, log } = connector(new FakePort());
  await c.connect();
  await c.disconnect();
  navigator.serial.requestPort = async () => { throw Object.assign(new Error('none'), { name: 'NotFoundError' }); };
  assert.strictEqual(await c.connect(), false);
  assert.match(log.last()[1], /cancelled/);
});

test('unplugging during the handshake reports the loss and never "connected"', async () => {
  const port = new FakePort({ answers: false });
  const { c, log } = connector(port);
  const connecting = c.connect();
  await settle();
  port.unplug();
  assert.strictEqual(await connecting, false);
  assert.deepStrictEqual(log.status.map(([s]) => s), ['connecting', 'disconnected']);
});
