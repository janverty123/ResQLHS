// "My alerts": the last 10 alerts and whether I checked in.
import { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { collection, query, orderBy, limit, where, onSnapshot, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { useStudent } from './StudentContext';
import { loadQueue } from '../storage';
import { onQueueChange } from '../checkin';
import { HAZARDS, HAZARD_LABEL } from '../hazards';
import { dayTime, tsMs } from '../time';
import { colors, spacing, type } from '../theme';
import { Screen, Card, Chip, EmptyState, Loading, Banner, IconTile } from '../ui';

export default function AlertsTab() {
  const { uid } = useStudent();
  const [alerts, setAlerts] = useState(null); // null = loading
  const [synced, setSynced] = useState(new Set()); // alert ids I checked in to (on the server)
  const [saved, setSaved] = useState(new Set()); // alert ids saved on my phone, not yet sent
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // If nothing arrives in 12 seconds, stop the spinner and say why.
  useEffect(() => {
    const t = setTimeout(() => {
      setAlerts((a) => {
        if (a === null) setError('Could not load alerts. Check your connection, then pull down to retry.');
        return a || [];
      });
    }, 12000);
    return () => clearTimeout(t);
  }, []);

  // Live list of the last 10 alerts.
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'alerts'), orderBy('sentAt', 'desc'), limit(10)),
        (snap) => {
          setAlerts(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          setError('');
        },
        () => {
          setAlerts((a) => a || []);
          setError('Could not load alerts. Check your connection.');
        }
      ),
    []
  );

  // My own check-ins (the rules allow reading only my own).
  const loadCheckins = useCallback(async () => {
    try {
      const snap = await getDocs(query(collection(db, 'checkins'), where('uid', '==', uid)));
      setSynced(new Set(snap.docs.filter((d) => !d.metadata.hasPendingWrites).map((d) => d.data().alertId)));
    } catch (e) {
      // Offline: keep what we had.
    }
    try {
      const queue = await loadQueue();
      setSaved(new Set(queue.filter((q) => q.uid === uid && !q.synced).map((q) => q.alertId)));
    } catch {
      setError('Could not read saved check-ins on this phone.');
    }
  }, [uid]);

  useEffect(() => {
    loadCheckins();
    return onQueueChange(loadCheckins);
  }, [loadCheckins, alerts]);

  async function onRefresh() {
    setRefreshing(true);
    await loadCheckins();
    setRefreshing(false);
  }

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <Text style={styles.title} accessibilityRole="header">School alert history</Text>
      <Text style={styles.description}>Recent school reports and your check-in status.</Text>
      {error ? <Banner tone="danger" text={error} style={{ marginBottom: 16 }} /> : null}
      {alerts === null ? <Loading text="Loading alerts..." /> : null}
      {alerts && alerts.length === 0 && !error ? (
        <EmptyState
          icon="bell-sleep-outline"
          title="No alerts yet"
          text="When school staff send an alert, it shows here with your check-in status."
        />
      ) : null}
      {alerts && alerts.length > 0 ? (
        <Card style={{ marginTop: spacing.xl }}>
          {alerts.map((a, i) => {
            const h = HAZARDS[a.hazard];
            const sent = tsMs(a.sentAt);
            const ended = tsMs(a.endedAt);
            const status = synced.has(a.id)
              ? { icon: 'check-circle', text: 'You checked in', tone: 'success' }
              : saved.has(a.id)
              ? { icon: 'cellphone', text: 'Saved on phone', tone: 'warning' }
              : { icon: 'close-circle-outline', text: 'No check-in', tone: 'neutral' };
            return (
              <View key={a.id} style={[styles.event, i < alerts.length - 1 && styles.divider]}>
                <View style={styles.eventHeading}>
                  <IconTile icon={h ? h.icon : 'bell-outline'} bg={a.active ? colors.dangerSoft : colors.primarySoft} fg={a.active ? colors.danger : colors.primary} />
                  <View style={styles.eventText}>
                    <Text style={styles.eventTitle}>{HAZARD_LABEL[a.hazard] || String(a.hazard || 'Alert')}</Text>
                    <Text style={styles.description}>Sent {sent ? dayTime(sent) : 'Waiting for school timestamp'}</Text>
                    {!a.active && ended ? <Text style={styles.description}>Ended {dayTime(ended)}</Text> : null}
                  </View>
                </View>
                <View style={styles.chips}>
                  <Chip icon={a.active ? 'alert-circle-outline' : 'check-all'} text={a.active ? 'Active' : 'Ended'} tone={a.active ? 'danger' : 'neutral'} />
                  <Chip icon={status.icon} text={status.text} tone={status.tone} />
                </View>
              </View>
            );
          })}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.title, color: colors.ink },
  description: { ...type.small, color: colors.muted, marginTop: spacing.xs },
  event: { paddingVertical: spacing.lg },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  eventHeading: { flexDirection: 'row', alignItems: 'flex-start' },
  eventText: { flex: 1, marginLeft: spacing.md },
  eventTitle: { ...type.heading, color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
});
