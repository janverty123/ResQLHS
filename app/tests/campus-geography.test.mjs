import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const readGeography = () => JSON.parse(readFileSync(new URL('../../shared/campus-geography.json', import.meta.url)));

test('the campus exterior uses mapped street bends and angled building outlines', () => {
  const map = readGeography();
  const avenue = map.roads.find(({ id }) => id === 151838677);
  const misaDeGallo = map.roads.find(({ id }) => id === 1086818957);
  assert.deepEqual(avenue.points[0], misaDeGallo.points[0]);
  assert.deepEqual(avenue.points[0], [121.0668998, 14.7265789]);
  assert.deepEqual(avenue.points[1], [121.0671633, 14.7269905]);
  assert.ok(avenue.points.some(([lon, lat]) => lon === 121.0675098 && lat === 14.7287200));

  const building = map.buildings.find(({ id }) => id === 771051034);
  assert.deepEqual(building.points.slice(0, 2), [[121.0667043, 14.727635], [121.0665519, 14.7270991]]);
  assert.equal(map.school.id, 10420999);
  assert.ok(map.school.points.length >= 8);
});
