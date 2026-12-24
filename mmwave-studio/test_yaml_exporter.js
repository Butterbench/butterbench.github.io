'use strict';
/** Export rules taken from ESPHome's own schemas (ld2450/number, ld2410/number, core config). */
const test = require('node:test');
const assert = require('node:assert');
const E = require('./yaml_exporter.js');

const zones = () => JSON.parse(JSON.stringify(E.DEFAULT_LD2450_CONFIG.zones));

test('LD2450: presence_timeout is present, it is a required key of number.ld2450', () => {
  assert.match(E.generateLD2450Yaml({}), /ld2450_id: ld2450_radar\n {4}presence_timeout:\n/);
});

test('LD2450: X stays inside -4860..4860, ESPHome ignores values outside', () => {
  const z = zones();
  z[0].x1 = -5500;
  z[0].x2 = 5500;
  const yaml = E.generateLD2450Yaml({ zones: z });
  assert.match(yaml, /id: z1_x1, value: -4860 /);
  assert.match(yaml, /id: z1_x2, value: 4860 /);
});

test('LD2450: repeated zone names and special characters give valid, distinct names', () => {
  const z = zones();
  z[1].name = z[0].name;
  z[2].name = 'Door \\ "x"';
  const yaml = E.generateLD2450Yaml({ zones: z });
  assert.match(yaml, /name: "Desk Zone 1 Targets"/);
  assert.match(yaml, /name: "Desk Zone 2 Targets"/);
  assert.ok(yaml.includes('name: "Door \\\\ \\"x\\" Targets"'));
});

test('LD2410: maximum gates stay inside 2..8', () => {
  const yaml = E.generateLD2410Yaml({ maxMoveGate: 0, maxStillGate: 1 });
  assert.match(yaml, /ld2410_max_move_gate\n {10}value: 2\n/);
  assert.match(yaml, /ld2410_max_still_gate\n {10}value: 2\n/);
});

test('device names are cut to 31 characters', () => {
  assert.ok(E.sanitizeSlug('my very long living room radar device name').length <= 31);
});
