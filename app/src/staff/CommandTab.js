import { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useStaff } from './StaffData';
import { useSession } from '../session';
import { HAZARDS, HAZARD_LABEL } from '../hazards';
import { dayTime, tsMs, tsHhmm } from '../time';
import { colors, radius, spacing, tabular, type } from '../theme';
import { Screen, Card, SectionTitle, AppButton, Chip, Banner, ListItem, IconTile } from '../ui';
import { getHeadcount } from './headcount';

export default function CommandTab({ navigation }) {
  const { profile } = useSession();
  const { alert, students, checkins, recent, error, headcountLive, requestSend, requestEnd } = useStaff();
  const { reported, awaiting } = useMemo(
    () => getHeadcount(students, checkins, alert?.id),
    [alert?.id, students, checkins]
  );
  const view = alert
    ? HAZARDS[alert.hazard] || { name: String(alert.hazard).toUpperCase(), color: colors.danger, icon: 'alert-octagon' }
    : null;

  return (
    <Screen>
      <Text accessibilityRole="header" style={styles.title}>School response</Text>
      <Text style={styles.hello}>{profile.staffId} · {profile.role}</Text>
      {error ? <Banner tone="danger" text={error} /> : null}
      {alert ? (
        <>
          <View style={styles.active}>
            <View style={[styles.activeHead, { borderLeftColor: view.color }]}>
              <Text style={styles.activeTitle}>{HAZARD_LABEL[alert.hazard] || 'School'} check-in</Text>
              <Text style={styles.activeSub}>Sent at {tsHhmm(alert.sentAt)}</Text>
            </View>
            <View style={styles.counts} accessibilityLiveRegion="polite">
              <Count value={students === null ? '—' : reported.length} label="Reported safe" />
              <Count value={students === null ? '—' : awaiting.length} label="Awaiting check-in" />
            </View>
            <Text style={styles.activeSub}>{headcountLive ? 'Synced self-reports. Verify attendance in person.' : 'Waiting for live check-ins. Counts may be incomplete.'}</Text>
          </View>
          <View style={styles.actions}>
            <AppButton title="Open student roster" icon="account-group-outline" onPress={() => navigation.navigate('Students')} />
            <AppButton title="End check-in" icon="stop-circle-outline" variant="outline" onPress={requestEnd} />
          </View>
        </>
      ) : (
        <View style={styles.actions}>
          <View style={styles.inactive}>
            <Text style={styles.inactiveTitle}>No active check-in</Text>
            <Text style={styles.note}>Send a post-event alert to open student check-in.</Text>
          </View>
          <AppButton title="Start earthquake check-in" icon="bell-alert-outline" variant="danger" onPress={() => requestSend('earthquake', 'manual', null)} />
        </View>
      )}

      <AppButton title="Weather reports" icon="weather-partly-rainy" variant="ghost" onPress={() => navigation.navigate('Weather')} style={styles.weather} />
      <Card>
        <SectionTitle icon="history">Recent alerts</SectionTitle>
        {recent && recent.length === 0 ? <Text style={styles.note}>No alerts yet.</Text> : null}
        {(recent || []).map((a, i) => {
          const h = HAZARDS[a.hazard];
          const sent = tsMs(a.sentAt);
          const ended = tsMs(a.endedAt);
          return (
            <ListItem
              key={a.id}
              last={i === recent.length - 1}
              leading={<IconTile icon={h ? h.icon : 'alert-octagon'} bg={h ? h.color : colors.muted} fg="#fff" round />}
              title={HAZARD_LABEL[a.hazard] || String(a.hazard)}
              subtitle={`${sent ? dayTime(sent) : '...'} by ${a.createdByStaffId || 'unknown'}`}
              trailing={
                a.active ? (
                  <Chip icon="alert" text="ACTIVE" tone="danger" />
                ) : (
                  <Chip icon="check-all" text={ended ? `Ended ${tsHhmm(a.endedAt)}` : 'Ended'} tone="neutral" />
                )
              }
            />
          );
        })}
      </Card>
    </Screen>
  );
}

function Count({ label, value }) {
  return (
    <View style={styles.count}>
      <Text style={styles.number}>{value}</Text>
      <Text style={styles.activeSub}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { ...type.display, color: colors.text },
  hello: { ...type.small, color: colors.muted, marginBottom: spacing.xl },
  note: { ...type.small, color: colors.muted, marginTop: spacing.sm },
  inactive: { padding: spacing.xl, backgroundColor: colors.primarySoft, borderRadius: radius.lg },
  inactiveTitle: { ...type.title, color: colors.primaryText },
  active: { backgroundColor: colors.ink, borderRadius: radius.lg, padding: spacing.xl, marginBottom: spacing.lg },
  activeHead: { borderLeftWidth: 3, paddingLeft: spacing.md },
  activeTitle: { ...type.title, color: colors.onInk },
  activeSub: { ...type.small, color: colors.onInkMuted },
  counts: { flexDirection: 'row', gap: spacing.lg, marginVertical: spacing.xl },
  count: { flex: 1 },
  number: { ...type.display, ...tabular, color: colors.onInk },
  actions: { gap: spacing.sm },
  weather: { alignSelf: 'flex-start', marginVertical: spacing.md },
});
