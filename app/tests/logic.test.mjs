// Run with: npm test  (uses Node's built-in test runner, no extra packages).
// Uses only FAKE data from tests/fixtures/.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { haversineKm, matchEarthquakeRule, earthquakeSuggestions, weatherSummary } from '../src/staff/logic.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const school = read('../../shared/school.json');
const rules = read('../../shared/rules.json');
const feed = read('../../tests/fixtures/usgs-sample.geojson');

test('haversine: same point is 0 km, one degree of latitude is about 111 km', () => {
  assert.equal(haversineKm(14.7, 121, 14.7, 121), 0);
  const d = haversineKm(0, 0, 1, 0);
  assert.ok(d > 110.5 && d < 111.8, `got ${d}`);
});

test('rule matching takes the first matching rule from rules.json', () => {
  assert.equal(matchEarthquakeRule(rules, 6.5, 100).level, 'red');
  assert.equal(matchEarthquakeRule(rules, 5.1, 40).level, 'orange');
  assert.equal(matchEarthquakeRule(rules, 4.2, 30).level, 'yellow');
});

test('no rule matches: nothing is suggested', () => {
  assert.equal(matchEarthquakeRule(rules, 3.0, 5), null);
  assert.equal(matchEarthquakeRule(rules, 6.5, 5000), null);
  assert.equal(matchEarthquakeRule({}, 7, 1), null);
});

test('fixture feed gives one orange suggestion (the near M5.1)', () => {
  const out = earthquakeSuggestions(feed, school, rules, '2026-12-07T00:00:00.000Z');
  assert.equal(out.length, 1);
  assert.equal(out[0].level, 'orange');
  assert.equal(out[0].suggestion.eventId, 'fake0001');
  assert.equal(out[0].suggestion.feed, 'usgs');
  assert.ok(out[0].suggestion.distanceKm > 20 && out[0].suggestion.distanceKm < 60);
  assert.equal(out[0].suggestion.fetchedAt, '2026-12-07T00:00:00.000Z');
});

test('weather summary takes the max of the next 24 hours', () => {
  const w = weatherSummary({ hourly: { wind_speed_10m: [5, 20, 10], wind_gusts_10m: [9, 30], precipitation: [0, 2.5] } });
  assert.deepEqual(w, { windKmh: 20, gustKmh: 30, rainMm: 2.5 });
  assert.equal(weatherSummary({}), null);
});
