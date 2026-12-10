// Small time helpers (phone's local time).
const pad = (n) => String(n).padStart(2, '0');

// milliseconds -> "HH:MM"
export function hhmm(ms) {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// milliseconds -> "Dec 7, 14:05"
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function dayTime(ms) {
  const d = new Date(ms);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${hhmm(ms)}`;
}

// Firestore Timestamp -> milliseconds. null while the server time is pending.
export function tsMs(ts) {
  return ts && typeof ts.toMillis === 'function' ? ts.toMillis() : null;
}

// Firestore Timestamp -> "HH:MM" (or "..." while pending).
export function tsHhmm(ts) {
  const ms = tsMs(ts);
  return ms == null ? '...' : hhmm(ms);
}
