import assert from 'node:assert/strict';
import test from 'node:test';
import { readCycloneStatus, readDailyForecast } from '../src/weather.js';
import { getHeadcount } from '../src/staff/headcount.js';

test('rain reports preserve zero and omit days with no reliable values', () => {
  assert.deepEqual(readDailyForecast({ daily: {
    time: ['2026-12-10', '2026-12-11', '2026-12-12', 'unavailable'],
    precipitation_probability_max: [0, null, 150, 80],
    precipitation_sum: [0, 4, -1, 3],
  } }), [
    { date: '2026-12-10', chance: 0, millimetres: 0 },
    { date: '2026-12-11', chance: null, millimetres: 4 },
  ]);
});

test('cyclone report only shows an all-clear from a visible, explicit PAGASA heading', () => {
  const title = 'No Active Tropical Cyclone outside the Philippine Area of Responsibility';
  assert.equal(readCycloneStatus(`<h3>${title}</h3>`), 'none');
  assert.equal(readCycloneStatus(`<!-- <h3>${title}</h3> --><h3>Advisory pending</h3>`), null);
  assert.equal(readCycloneStatus('<h3>Tropical Cyclone Advisory No. 1</h3>'), null);
});

test('headcount uses only current reports from students in the roster', () => {
  const students = [{ uid: 'one', studentId: 'STU-0001' }, { uid: 'two', studentId: 'STU-0002' }];
  const reports = [
    { alertId: 'old', uid: 'two', tappedAt: 10 },
    { alertId: 'current', uid: 'one', tappedAt: 20 },
    { alertId: 'current', uid: 'one', tappedAt: 30 },
    { alertId: 'current', uid: 'unknown', tappedAt: 40 },
  ];
  const { reported, awaiting } = getHeadcount(students, reports, 'current');
  assert.deepEqual(reported, [{ ...students[0], checkin: reports[2] }]);
  assert.deepEqual(awaiting, [students[1]]);
});
