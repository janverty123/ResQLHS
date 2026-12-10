import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const require = createRequire(import.meta.url);
const { transformFileSync } = require('@babel/core');
const filename = resolve(dirname(fileURLToPath(import.meta.url)), '../src/map/deviceLocationLogic.js');
const compiled = transformFileSync(filename, {
  babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs'],
}).code;
const module = { exports: {} };
new Function('require', 'module', 'exports', compiled)(createRequire(filename), module, module.exports);
const { estimateCampusLocation } = module.exports;
const now = 100000;
const options = { now, allowDemoHotspots: true, demoBuildingId: 'mathay' };
const wifi = (ssid, level, timestamp = now, bssid = '') => ({ ssid, bssid, level, timestamp });
const reading = (signals, gps = null) => ({ status: 'ok', wifi: signals, gps, capturedAt: now });

test('demo floor detection requires opt-in and a valid selected building', () => {
  const signals = reading([wifi('ResQ-Floor-1', -40)]);
  assert.equal(estimateCampusLocation(signals, { now }).floor, null);
  assert.equal(estimateCampusLocation(signals, { ...options, demoBuildingId: null }).floor, null);
  const estimate = estimateCampusLocation(signals, options);
  assert.equal(estimate.buildingId, 'mathay');
  assert.equal(estimate.floor, 1);
  assert.equal(estimate.source, 'demo');
});

test('overlapping, weak, and old Wi-Fi observations leave floor uncertain', () => {
  assert.equal(estimateCampusLocation(reading([wifi('ResQ-Floor-1', -45), wifi('ResQ-Floor-2', -49)]), options).floor, null);
  assert.equal(estimateCampusLocation(reading([wifi('ResQ-Floor-1', -90)]), options).floor, null);
  assert.equal(estimateCampusLocation(reading([wifi('ResQ-Floor-1', -40, now - 60000)]), options).floor, null);
  assert.equal(estimateCampusLocation(reading([wifi('ResQ-Floor-1', -40, now + 60000)]), options).floor, null);
  assert.equal(estimateCampusLocation(reading([wifi('ResQ-Floor-1', -45), wifi('ResQ-Floor-2', -65)]), options).floor, 1);
});

test('verified access point identifiers work independently of network names', () => {
  const accessPoints = [{ bssid: '02:00:00:00:00:01', buildingId: 'sonny', floor: 4 }];
  const result = estimateCampusLocation(reading([wifi('Example test network', -45, now, '02:00:00:00:00:01')]), { now, accessPoints });
  assert.equal(result.source, 'wifi');
  assert.equal(result.floor, 4);
  assert.equal(result.buildingId, 'sonny');
  const duplicate = [...accessPoints, { ...accessPoints[0], floor: 3 }];
  assert.equal(estimateCampusLocation(reading([wifi('Example test network', -45, now, '02:00:00:00:00:01')]), { now, accessPoints: duplicate }).floor, null);
});

test('a hotspot cannot select a floor beyond the building floor count', () => {
  const estimate = estimateCampusLocation(reading([wifi('ResQ-Floor-2', -40)]), { ...options, demoBuildingId: 'green-house' });
  assert.equal(estimate.floor, null);
});

test('GPS identifies checked footprint only when the accuracy circle fits inside it', () => {
  const geography = require('../../shared/campus-geography.json');
  const footprint = geography.buildings.find(({ id }) => id === 771051036);
  const longitude = footprint.points.reduce((total, point) => total + point[0] / footprint.points.length, 0);
  const latitude = footprint.points.reduce((total, point) => total + point[1] / footprint.points.length, 0);
  const gps = { longitude, latitude, accuracy: 2, timestamp: now };
  const result = estimateCampusLocation(reading([], gps), { now });
  assert.equal(result.buildingId, 'mathay');
  assert.equal(result.floor, null);
  assert.equal(estimateCampusLocation(reading([], { ...gps, accuracy: 100 }), { now }).buildingId, null);
  assert.equal(estimateCampusLocation(reading([], { ...gps, timestamp: now - 60000 }), { now }).buildingId, null);
  const accessPoints = [{ bssid: '02:00:00:00:00:02', buildingId: 'sonny', floor: 2 }];
  assert.equal(estimateCampusLocation(reading([wifi('Example', -40, now, accessPoints[0].bssid)], gps), { now, accessPoints }).status, 'uncertain');
  assert.equal(estimateCampusLocation(reading([wifi('Example', -40, now, accessPoints[0].bssid)], gps), { now, accessPoints }).buildingId, null);
});

test('permission and runtime failures have actionable map messages', () => {
  assert.match(estimateCampusLocation({ status: 'permission' }, { now }).message, /Allow precise location/);
  assert.match(estimateCampusLocation({ status: 'unavailable' }, { now }).message, /installed Android/);
  assert.equal(estimateCampusLocation(null, { now }).floor, null);
});
