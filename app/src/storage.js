// Small AsyncStorage helpers (data saved on the phone).
import AsyncStorage from '@react-native-async-storage/async-storage';

async function getJson(key, fallback) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

async function setJson(key, value) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    // Ignore: nothing else we can do on the phone.
  }
}

// ---- Last alert (shown when there is no connection) ----
// { alertId, hazard, sentAtMs, active }
export const loadLastAlert = () => getJson('lastAlert', null);
export const saveLastAlert = (a) => setJson('lastAlert', a);

// ---- Student id cache (so a known student can open the app offline) ----
export const loadStudentId = (uid) => getJson(`studentId:${uid}`, null);
export const saveStudentId = (uid, id) => setJson(`studentId:${uid}`, id);

// ---- When did this alert first appear on this phone? (ms) ----
export async function getOrSetDisplayedAt(alertId) {
  const key = `displayedAt:${alertId}`;
  const old = await getJson(key, null);
  if (old) return { displayedAt: old, first: false };
  const now = Date.now();
  await setJson(key, now);
  return { displayedAt: now, first: true };
}

// ---- Alerts we already sent a local notification for ----
export async function markNotified(alertId) {
  const key = `notified:${alertId}`;
  if (await getJson(key, false)) return false;
  await setJson(key, true);
  return true;
}

// ---- Check-in queue ----
// Each item: { alertId, uid, studentId, displayedAt, tappedAt, synced, syncedAtMs }
export async function loadQueue() {
  const raw = await AsyncStorage.getItem('checkinQueue');
  const queue = raw ? JSON.parse(raw) : [];
  if (!Array.isArray(queue)) throw new Error('Invalid check-in queue');
  return queue;
}
export const saveQueue = (queue) => AsyncStorage.setItem('checkinQueue', JSON.stringify(queue));

// ---- Role cache (so a known account can open the app offline) ----
// { role: 'student' | 'staff', studentId?, staffId?, staffRole? }
export const loadRole = (uid) => getJson(`role:${uid}`, null);
export const saveRole = (uid, r) => setJson(`role:${uid}`, r);
