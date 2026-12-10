import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { transformFileSync } = require('@babel/core');
const source = transformFileSync(fileURLToPath(new URL('../src/checkin.js', import.meta.url)), {
  babelrc: false,
  configFile: false,
  plugins: ['@babel/plugin-transform-modules-commonjs'],
}).code;

function loadCheckinQueue() {
  let saved = [];
  let failWrite = false;
  let serverPending = false;
  let serverExists = false;
  const writes = [];
  const dependencies = {
    'firebase/firestore': {
      doc: (_db, collection, id) => ({ collection, id }),
      getDocFromServer: async () => ({
        exists: () => serverExists,
        metadata: { hasPendingWrites: serverPending },
      }),
      setDoc: async (ref, item) => { writes.push({ ref, item }); },
      serverTimestamp: () => 'server timestamp',
    },
    './firebase': { db: {} },
    './storage': {
      loadQueue: async () => structuredClone(saved),
      saveQueue: async (queue) => {
        if (failWrite) throw new Error('device write failed');
        saved = structuredClone(queue);
      },
    },
  };
  const api = {};
  new Function('require', 'exports', source)((name) => dependencies[name], api);
  return {
    ...api, writes, rows: () => saved,
    rejectWrites: (value) => { failWrite = value; },
    serverState: ({ exists, pending }) => { serverExists = exists; serverPending = pending; },
  };
}

const student = { uid: 'student-one', studentId: 'STU-0001', displayedAt: 10 };

test('a failed device save rejects and a subsequent check-in can still be saved', async () => {
  const queue = loadCheckinQueue();
  queue.rejectWrites(true);
  await assert.rejects(queue.queueCheckin({ ...student, alertId: 'failed' }), /device write failed/);
  assert.deepEqual(queue.rows(), []);
  queue.rejectWrites(false);
  await Promise.all([
    queue.queueCheckin({ ...student, alertId: 'first' }),
    queue.queueCheckin({ ...student, alertId: 'second' }),
  ]);
  assert.deepEqual(queue.rows().map((item) => item.alertId), ['first', 'second']);
});

test('a pending server write stays queued and a confirmed retry preserves the original tap time', async () => {
  const queue = loadCheckinQueue();
  const saved = await queue.queueCheckin({ ...student, alertId: 'one' });
  queue.serverState({ exists: true, pending: true });
  await queue.flushQueue(student.uid);
  assert.equal(queue.rows()[0].synced, false);
  assert.equal(queue.writes.length, 0);
  queue.serverState({ exists: false, pending: false });
  await queue.flushQueue(student.uid);
  assert.equal(queue.writes[0].item.tappedAt, saved.tappedAt);
  assert.equal(queue.rows()[0].synced, true);
});
