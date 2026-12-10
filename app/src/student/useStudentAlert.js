// Watches Firestore for an active alert (alerts where active == true).
// Online: the live alert. Offline: the last saved alert, if it was still active.
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { HAZARDS } from '../hazards';
import { loadLastAlert, saveLastAlert, markNotified } from '../storage';
import { postLocalAlert } from '../notify';

export function useStudentAlert() {
  const [alertData, setAlertData] = useState(null); // live active alert
  const [offline, setOffline] = useState(false);
  const [lastAlert, setLastAlert] = useState(null); // saved copy
  const [lastChecked, setLastChecked] = useState(null); // ms

  useEffect(() => {
    loadLastAlert().then(setLastAlert);
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'alerts'), where('active', '==', true));
    return onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        if (snap.metadata.fromCache) {
          // Not talking to the server: show the saved alert instead.
          setOffline(true);
          return;
        }
        setOffline(false);
        setLastChecked(Date.now());
        // If there are several active alerts, take the newest sentAt.
        let newest = null;
        snap.forEach((d) => {
          const data = d.data();
          const sentAtMs = data.sentAt && data.sentAt.toMillis ? data.sentAt.toMillis() : 0;
          if (!newest || sentAtMs > newest.sentAtMs) {
            newest = { alertId: d.id, hazard: data.hazard, sentAtMs };
          }
        });
        setAlertData(newest);
        if (newest) {
          const copy = { ...newest, active: true };
          saveLastAlert(copy);
          setLastAlert(copy);
          // App not on screen: post a local notification with sound.
          if (AppState.currentState !== 'active') {
            markNotified(newest.alertId).then((first) => {
              if (first) {
                const h = HAZARDS[newest.hazard];
                postLocalAlert(`${h ? h.name : 'ALERT'} alert`, 'Open ResQLHS now.');
              }
            });
          }
        } else {
          // Alert ended: remember that, so it is not shown as active offline.
          loadLastAlert().then((old) => {
            if (old && old.active) {
              const copy = { ...old, active: false };
              saveLastAlert(copy);
              setLastAlert(copy);
            }
          });
        }
      },
      () => setOffline(true) // listener error (for example no access)
    );
  }, []);

  const shownAlert = offline ? (lastAlert && lastAlert.active ? lastAlert : null) : alertData;
  return { shownAlert, offline, lastAlert, lastChecked };
}
