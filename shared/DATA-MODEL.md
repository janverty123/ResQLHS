# ResQLHS data model (Firestore) — prototype, 7 Dec 2026

Both app/ and dashboard/ MUST follow this exactly. Rules are in /firestore.rules.
All IDs and people are FAKE (STU-0001…, STAFF-01…).

## staff/{uid}   (written only by an admin via CLI/console, never by the apps)
{ staffId: "STAFF-01", role: "principal" | "teacher", canSendAlarm: true }
- Only "specially picked staff" (principal + selected teachers) get a doc here.
- Dashboard: after sign-in, read staff/{auth.uid}. Missing or canSendAlarm != true → show "Not allowed" and sign out.

## students/{uid}   (admin only)
{ studentId: "STU-0001" }
- Staff can read all (for the "Not yet safe" list). A student can read only their own.

## alerts/{autoId}
{
  hazard: "earthquake" | "typhoon",        // key into shared/actions.json
  active: true,                             // false after "End alert"
  createdBy: <staff uid>, createdByStaffId: "STAFF-01",
  sentAt: serverTimestamp(),                // must be serverTimestamp (rules check request.time)
  source: "manual" | "suggestion",
  suggestion: null | { feed: "usgs"|"open-meteo", eventId, magnitude, distanceKm, eventTime, publishedTime, fetchedAt }  // optional, for research
  // set by "End alert" (update may touch ONLY these 3 fields):
  endedAt: serverTimestamp(), endedBy: <staff uid>   (and active: false)
}
- Current alert = query alerts where active == true (no orderBy, so no index needed); if several, pick the newest sentAt on the client.
- Student phones read alerts; only picked staff create/end them.

## checkins/{alertId}_{uid}
{
  alertId, uid, studentId: "STU-0001",      // studentId must equal students/{uid}.studentId
  displayedAt: <number, ms, phone clock>,   // when the alert screen appeared
  tappedAt: <number, ms, phone clock>,      // when "I'm safe" was tapped
  syncedAt: serverTimestamp()               // must be serverTimestamp
}
- Create only (no update/delete). The doc id MUST be `${alertId}_${uid}`.
- Retry rule for the phone queue: a second create on an existing doc is DENIED. Before retrying, getDoc(checkins/{alertId}_{uid}); if it exists, mark the queue item as synced.
- Dashboard shows ONLY synced check-ins (label: "synced check-ins only").

## Research timestamps
sentAt (alerts) → displayedAt → tappedAt → syncedAt (checkins). For suggestion-based alerts also eventTime / publishedTime / fetchedAt.
