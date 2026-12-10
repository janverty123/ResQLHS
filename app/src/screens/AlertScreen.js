import { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Vibration, Platform } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HAZARDS, getAction } from '../hazards';
import { getOrSetDisplayedAt } from '../storage';
import { queueCheckin, getCheckin, flushQueue, onQueueChange } from '../checkin';
import { dayTime, hhmm } from '../time';
import { colors, spacing, radius, type, tabular } from '../theme';
import { AppButton, Banner, PendingTag } from '../ui';

export default function AlertScreen({ alert, uid, studentId, offline, onMap, myBuildingId }) {
  const insets = useSafeAreaInsets();
  const hazard = HAZARDS[alert.hazard] || { name: 'SCHOOL ALERT', icon: 'bell-alert-outline' };
  const action = getAction(alert.hazard);
  const displayedAtRef = useRef(null);
  const [checkin, setCheckin] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getOrSetDisplayedAt(alert.alertId).then(({ displayedAt, first }) => {
      if (cancelled) return;
      displayedAtRef.current = displayedAt;
      if (first && Platform.OS !== 'web') Vibration.vibrate([0, 600, 300, 600]);
    }).catch(() => {});
    return () => { cancelled = true; if (Platform.OS !== 'web') Vibration.cancel(); };
  }, [alert.alertId]);

  useEffect(() => {
    let alive = true;
    setCheckin(null);
    setError('');
    const refresh = () => getCheckin(alert.alertId, uid).then((value) => { if (alive) setCheckin(value); }).catch(() => {
      if (alive) setError('Could not read your saved check-in. Please try again.');
    });
    refresh();
    flushQueue(uid).then(refresh).catch(() => {});
    const unsubscribe = onQueueChange(refresh);
    return () => { alive = false; unsubscribe(); };
  }, [alert.alertId, uid]);

  async function handleSafe() {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const item = await queueCheckin({ alertId: alert.alertId, uid, studentId, displayedAt: displayedAtRef.current || Date.now() });
      setCheckin(item);
      flushQueue(uid).catch(() => {});
    } catch {
      setError('Your check-in could not be saved. Tap again to retry.');
    } finally { setSaving(false); }
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xl }]}>
      <View style={styles.top} accessibilityRole="alert">
        <Icon name={hazard.icon} size={25} color={colors.danger} />
        <Text style={styles.hazard}>{hazard.name}</Text>
        <Text style={styles.school}>SCHOOL ALERT</Text>
      </View>
      <Text style={[styles.time, tabular]}>Sent by school staff {dayTime(alert.sentAtMs)}</Text>
      {offline ? <Banner tone="warning" text="Showing a saved alert. Its status may have changed while offline." style={styles.notice} /> : null}

      <View style={styles.intro}>
        <View style={styles.symbol}><Icon name={action.approved ? action.glyph : 'account-check-outline'} size={62} color={colors.ink} /></View>
        <Text style={styles.title} accessibilityRole="header">{action.approved ? action.label : 'School check-in'}</Text>
        {action.approved && action.detail ? <Text style={styles.description}>{action.detail}</Text> : null}
        {!action.approved ? <PendingTag style={{ marginTop: spacing.md }} /> : null}
      </View>

      <View style={styles.checkin} accessibilityLiveRegion="polite">
        {checkin ? (
          <>
            <Icon name={checkin.synced ? 'check-circle' : 'cellphone-check'} size={43} color={colors.successText} />
            <Text style={styles.checkinTitle}>{checkin.synced ? 'Check-in sent' : 'Saved on this phone'}</Text>
            <Text style={styles.checkinDescription}>{checkin.synced ? `School received your safe report at ${hhmm(checkin.syncedAtMs)}.` : 'Your report will send when a connection is available. Staff have not received it yet.'}</Text>
          </>
        ) : (
          <>
            <Text style={styles.checkinTitle}>Let your school know</Text>
            <Text style={styles.checkinDescription}>Tap when you can report that you are safe.</Text>
            <AppButton title="I'm safe" icon="check-circle-outline" big loading={saving} onPress={handleSafe} style={styles.safeButton} />
          </>
        )}
        {error ? <Banner text={error} style={styles.notice} /> : null}
      </View>
      <AppButton title={myBuildingId ? 'Open my campus map' : 'Open campus map'} icon="map-marker-path" variant="outline" onPress={onMap} />
      <Text style={styles.connection}>{offline ? 'Offline' : 'New alerts need internet'} / Check-ins save on your phone first.</Text>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  page: { backgroundColor: colors.background },
  content: { flexGrow: 1, paddingHorizontal: spacing.xl },
  top: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm, paddingBottom: spacing.md, borderBottomWidth: 2, borderBottomColor: colors.danger },
  hazard: { ...type.heading, color: colors.dangerText },
  school: { ...type.caption, color: colors.muted, marginLeft: 'auto' },
  time: { ...type.small, color: colors.muted, marginTop: spacing.md },
  notice: { marginTop: spacing.md },
  intro: { paddingVertical: spacing.xl, alignItems: 'flex-start' },
  symbol: { width: 100, height: 100, borderRadius: 24, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  title: { ...type.display, color: colors.ink, marginTop: spacing.lg },
  description: { ...type.body, color: colors.text, marginTop: spacing.md },
  checkin: { backgroundColor: colors.surface, padding: spacing.xl, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.lg },
  checkinTitle: { ...type.title, color: colors.ink, marginTop: spacing.sm },
  checkinDescription: { ...type.body, color: colors.muted, marginTop: spacing.sm },
  safeButton: { marginTop: spacing.xl },
  connection: { ...type.small, color: colors.muted, marginTop: spacing.lg },
});
