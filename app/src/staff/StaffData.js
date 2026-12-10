// Live data for staff screens, shared by all staff tabs:
//   alert     the active alert (newest if several), or null
//   students  all students  [{ uid, studentId }]
//   checkins  synced check-ins for the active alert
//   recent    last 10 alerts (including ended)
// It also holds the "send alert" confirm box, so Command and Suggestions share it.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  addDoc, collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc, where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { useSession } from '../session';
import { HAZARDS } from '../hazards';
import { tsMs } from '../time';
import { ConfirmModal } from '../ui';

const StaffContext = createContext(null);
export const useStaff = () => useContext(StaffContext);

export function StaffProvider({ children }) {
  const { uid, profile } = useSession();
  const [alert, setAlert] = useState(null);
  const [students, setStudents] = useState(null); // null = loading
  const [rosterLive, setRosterLive] = useState(false);
  const [checkins, setCheckins] = useState([]);
  const [verifiedCheckinsFor, setVerifiedCheckinsFor] = useState(null);
  const [recent, setRecent] = useState(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null); // { hazard, source, suggestion }
  const [ending, setEnding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  // Active alerts (no orderBy, so no index). If several, take the newest sentAt.
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'alerts'), where('active', '==', true)),
        (snap) => {
          const all = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          // A pending server timestamp is null for a moment: treat as newest.
          const ms = (a) => tsMs(a.sentAt) ?? Infinity;
          all.sort((a, b) => ms(b) - ms(a));
          setAlert(all[0] || null);
          setError('');
        },
        () => setError('Could not load alerts.')
      ),
    []
  );

  useEffect(
    () =>
      onSnapshot(
        collection(db, 'students'),
        { includeMetadataChanges: true },
        (snap) => {
          setStudents(snap.docs.map((d) => ({ uid: d.id, studentId: d.data().studentId })));
          setRosterLive(!snap.metadata.fromCache);
        },
        () => {
          setRosterLive(false);
          setStudents((s) => s || []);
          setError('Could not load students.');
        }
      ),
    []
  );

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'alerts'), orderBy('sentAt', 'desc'), limit(10)),
        (snap) => setRecent(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        () => setRecent((r) => r || [])
      ),
    []
  );

  // Check-ins for the current alert only.
  const alertId = alert ? alert.id : null;
  useEffect(() => {
    if (!alertId) {
      setCheckins([]);
      return undefined;
    }
    return onSnapshot(
      query(collection(db, 'checkins'), where('alertId', '==', alertId)),
      { includeMetadataChanges: true },
      (snap) => {
        setCheckins(snap.docs.map((d) => d.data()));
        setVerifiedCheckinsFor(snap.metadata.fromCache ? null : alertId);
      },
      () => {
        setVerifiedCheckinsFor(null);
        setError('Could not load check-ins.');
      }
    );
  }, [alertId]);

  const requestSend = useCallback((hazard, source, suggestion) => {
    setActionError('');
    setPending({ hazard, source, suggestion: suggestion || null });
  }, []);

  async function sendAlert() {
    setBusy(true);
    setActionError('');
    try {
      await addDoc(collection(db, 'alerts'), {
        hazard: pending.hazard,
        active: true,
        createdBy: uid,
        createdByStaffId: profile.staffId,
        sentAt: serverTimestamp(),
        source: pending.source,
        suggestion: pending.suggestion,
      });
      setPending(null);
    } catch (e) {
      setActionError('Could not send. Check your internet and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function endAlert() {
    setBusy(true);
    setActionError('');
    try {
      // Rules allow ONLY these 3 fields.
      await updateDoc(doc(db, 'alerts', alert.id), { active: false, endedAt: serverTimestamp(), endedBy: uid });
      setEnding(false);
    } catch (e) {
      setActionError('Could not end the alert. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const value = useMemo(
    () => ({
      alert, students, checkins, recent, error, requestSend,
      headcountLive: rosterLive && Boolean(alertId) && verifiedCheckinsFor === alertId,
      requestEnd: () => {
        setActionError('');
        setEnding(true);
      },
    }),
    [alert, alertId, students, checkins, recent, error, requestSend, rosterLive, verifiedCheckinsFor]
  );

  const pendingName = pending && HAZARDS[pending.hazard] ? HAZARDS[pending.hazard].name : '';
  const endName = alert && HAZARDS[alert.hazard] ? HAZARDS[alert.hazard].name : 'this';

  return (
    <StaffContext.Provider value={value}>
      {children}
      {pending ? (
        <ConfirmModal
          title={pending.hazard === 'earthquake' ? 'Start earthquake check-in?' : `Send ${pendingName} alert?`}
          text="The alert opens check-in for students connected to ResQLHS."
          confirmLabel="Send alert"
          busy={busy}
          error={actionError}
          onConfirm={sendAlert}
          onCancel={() => setPending(null)}
        />
      ) : null}
      {ending && alert ? (
        <ConfirmModal
          title={`End the ${endName.toLowerCase()} alert?`}
          text="Connected students will stop seeing the active check-in."
          confirmLabel="End alert"
          busy={busy}
          error={actionError}
          onConfirm={endAlert}
          onCancel={() => setEnding(false)}
        />
      ) : null}
    </StaffContext.Provider>
  );
}
