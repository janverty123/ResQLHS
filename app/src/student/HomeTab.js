import { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { getBuildings } from '../map';
import { useStudent } from './StudentContext';
import { flushQueue } from '../checkin';
import { hhmm, dayTime } from '../time';
import { HAZARDS, HAZARD_LABEL } from '../hazards';
import { colors, spacing, type, tabular } from '../theme';
import { Screen, Card, Banner, IconTile, ListItem } from '../ui';

export default function HomeTab({ navigation }) {
  const { offline, lastAlert, lastChecked, myBuildingId, myFloor, uid, studentId } = useStudent();
  const [refreshing, setRefreshing] = useState(false);
  async function onRefresh() {
    setRefreshing(true);
    try { await flushQueue(uid); } finally { setRefreshing(false); }
  }
  const building = (getBuildings() || []).find((item) => item.id === myBuildingId);
  const lastHazard = lastAlert ? HAZARDS[lastAlert.hazard] : null;
  const status = offline ? 'Connection unavailable' : lastChecked ? 'No active school alert' : 'Checking school updates';
  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <Text style={styles.greeting} accessibilityRole="header">Campus status</Text>
      <View style={styles.accountRow}>
        <Text style={styles.meta}>{studentId || 'Student account'}</Text>
        <Icon name={offline ? 'wifi-off' : 'wifi'} size={18} color={colors.muted} />
      </View>

      <View style={styles.status} accessibilityLiveRegion="polite">
        <Icon name={offline ? 'wifi-off' : lastChecked ? 'bell-check-outline' : 'progress-clock'} size={25} color={colors.primary} />
        <View style={styles.rowBody}>
          <Text style={styles.statusTitle}>{status}</Text>
          <Text style={[styles.meta, tabular]}>{lastChecked ? `Last checked ${hhmm(lastChecked)}` : 'School updates need internet.'}</Text>
        </View>
      </View>
      {offline ? <Banner tone="warning" text="Your campus map is available. New alerts and check-in uploads need a connection." style={styles.space} /> : null}
      {offline && lastAlert ? <Text style={styles.meta}>Saved alert from {dayTime(lastAlert.sentAtMs)}. Its status may have changed.</Text> : null}

      <Card tone="primary" style={styles.mapCard} onPress={() => navigation.navigate('Map')} accessibilityLabel="Open campus map">
        <View style={styles.mapHeading}>
          <Icon name="map-marker-path" size={35} color={colors.onInk} />
          <Icon name="arrow-top-right" size={25} color={colors.onInkMuted} />
        </View>
        <Text style={styles.mapTitle}>Campus map</Text>
        <Text style={styles.mapDescription}>{building ? `${building.name}${myFloor ? ` / Floor ${myFloor}` : ''}` : 'Buildings, floors, and your campus route'}</Text>
        <View style={styles.mapFooter}>
          <Text style={styles.mapFooterText}>{building ? 'Saved starting point' : 'Choose your building on the map'}</Text>
          <Text style={styles.mapFooterText}>Open map</Text>
        </View>
      </Card>

      <Text style={styles.sectionTitle}>School updates</Text>
      {lastAlert ? (
        <ListItem last leading={<IconTile icon={lastHazard?.icon || 'bell-outline'} bg={colors.dangerSoft} fg={colors.danger} />}
          title={HAZARD_LABEL[lastAlert.hazard] || 'School alert'} subtitle={`Sent ${dayTime(lastAlert.sentAtMs)}`}
          trailing={<Icon name="chevron-right" size={24} color={colors.muted} />} onPress={() => navigation.navigate('Alerts')} />
      ) : <Text style={styles.body}>School alerts and your check-in history will appear here.</Text>}
      <View style={styles.links}>
        <ListItem leading={<IconTile icon="weather-partly-rainy" />} title="Weather reports" subtitle="Rain outlook and PAGASA advisories"
          trailing={<Icon name="chevron-right" size={23} color={colors.muted} />} onPress={() => navigation.navigate('Weather')} />
        <ListItem leading={<IconTile icon="book-open-outline" />} title="Safety guide" subtitle="School safety content and evacuation area"
          trailing={<Icon name="chevron-right" size={23} color={colors.muted} />} onPress={() => navigation.navigate('Guide')} />
        <ListItem last leading={<IconTile icon="bell-outline" />} title="Alert history" subtitle="Your recent school alerts and check-ins"
          trailing={<Icon name="chevron-right" size={23} color={colors.muted} />} onPress={() => navigation.navigate('Alerts')} />
      </View>
    </Screen>
  );
}
const styles = StyleSheet.create({
  greeting: { ...type.display, color: colors.ink, marginTop: spacing.sm },
  accountRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.md },
  meta: { ...type.small, color: colors.muted },
  status: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.xl },
  rowBody: { flex: 1, marginLeft: spacing.md },
  statusTitle: { ...type.bodyStrong, color: colors.text, marginBottom: 2 },
  space: { marginBottom: spacing.lg },
  mapCard: { padding: spacing.xl, marginTop: spacing.sm, marginBottom: spacing.xxl },
  mapHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mapTitle: { ...type.title, color: colors.onInk, marginTop: spacing.xl },
  mapDescription: { ...type.body, color: colors.onInkMuted, marginTop: spacing.sm },
  mapFooter: { marginTop: spacing.xl, paddingTop: spacing.lg, borderTopWidth: 1, borderTopColor: '#52736B', gap: spacing.sm, flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
  mapFooterText: { ...type.caption, color: colors.onInk },
  sectionTitle: { ...type.heading, color: colors.ink, marginBottom: spacing.sm },
  body: { ...type.body, color: colors.muted },
  links: { marginTop: spacing.xl },
});
