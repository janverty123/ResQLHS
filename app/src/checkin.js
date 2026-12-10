// "I'm safe" check-in. Save on the phone FIRST (queue), then upload.
// Data shape follows shared/DATA-MODEL.md exactly.
import { doc, setDoc, getDocFromServer, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import { loadQueue, saveQueue } from './storage';

// Give up waiting after a while. Without a connection, setDoc never finishes,
// so we must not wait forever.
async function withTimeout(promise, ms = 8000) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), ms); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

// Screens ask to be told when the queue changes.
const listeners = new Set();
export function onQueueChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function notify() {
  listeners.forEach((fn) => fn());
}

let localWrite = Promise.resolve();
function editQueue(edit) {
  const next = localWrite.then(async () => {
    const queue = await loadQueue();
    const { items, value } = edit(queue);
    if (items !== queue) {
      await saveQueue(items);
      notify();
    }
    return value;
  });
  localWrite = next.catch(() => {});
  return next;
}

// Step 1: save to the phone. Returns the saved item.
export function queueCheckin({ alertId, uid, studentId, displayedAt }) {
  const tappedAt = Date.now();
  return editQueue((queue) => {
    const existing = queue.find((item) => item.alertId === alertId && item.uid === uid);
    if (existing) return { items: queue, value: existing };
    const item = { alertId, uid, studentId, displayedAt, tappedAt, synced: false, syncedAtMs: null };
    return { items: [...queue, item], value: item };
  });
}

export async function getCheckin(alertId, uid) {
  const queue = await loadQueue();
  return queue.find((q) => q.alertId === alertId && q.uid === uid) || null;
}

function markSynced(alertId, uid) {
  return editQueue((queue) => ({
    items: queue.map((item) =>
      item.alertId === alertId && item.uid === uid ? { ...item, synced: true, syncedAtMs: Date.now() } : item
    ),
  }));
}

// Step 2: upload every item that is not synced yet. Safe to call often.
let busy = false;
export async function flushQueue(uid) {
  if (busy) return;
  busy = true;
  try {
    const queue = await loadQueue();
    for (const item of queue) {
      if (item.synced || item.uid !== uid) continue;
      const ref = doc(db, 'checkins', `${item.alertId}_${item.uid}`);
      try {
        // A second create is denied by the rules, so first ask the SERVER
        // whether the check-in already exists.
        const snap = await withTimeout(getDocFromServer(ref));
        if (snap.metadata.hasPendingWrites) continue;
        if (!snap.exists()) {
          await withTimeout(
            setDoc(ref, {
              alertId: item.alertId,
              uid: item.uid,
              studentId: item.studentId,
              displayedAt: item.displayedAt,
              tappedAt: item.tappedAt,
              syncedAt: serverTimestamp(),
            })
          );
        }
        await markSynced(item.alertId, item.uid);
      } catch (e) {
        // No connection or a server error: keep it in the queue, try again later.
      }
    }
  } catch {
    // Leave the queue intact if the device cannot read it.
  } finally {
    busy = false;
  }
}

export async function hasPending(uid) {
  try {
    const queue = await loadQueue();
    return queue.some((item) => !item.synced && item.uid === uid);
  } catch {
    return false;
  }
}
