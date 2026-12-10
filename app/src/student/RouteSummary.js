// Shows the route from my building to the gate / evacuation area.
// Text comes from the map module. It is always marked PENDING DRRM APPROVAL.
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { getRouteSummary } from '../map';
import { colors, spacing, type } from '../theme';
import { PendingTag } from '../ui';

// maxSteps: show only the first few steps on small cards.
export default function RouteSummary({ buildingId, maxSteps = 4 }) {
  const route = buildingId ? getRouteSummary(buildingId) : null;
  if (!route) {
    return <Text style={styles.empty}>Pick your building to see your route.</Text>;
  }
  const steps = (route.steps || []).slice(0, maxSteps);
  return (
    <View>
      <View style={styles.head}>
        <Icon name="walk" size={22} color={colors.primary} />
        <Text style={styles.title} numberOfLines={2}>
          {route.buildingName} to {route.gateName}
        </Text>
      </View>
      {steps.map((s, i) => (
        <View key={i} style={styles.step}>
          <View style={styles.num}><Text style={styles.numText}>{i + 1}</Text></View>
          <Text style={styles.line}>{typeof s === 'string' ? s : s.text}</Text>
        </View>
      ))}
      {route.approximate ? <Text style={styles.note}>Route is approximate.</Text> : null}
      <PendingTag style={{ marginTop: spacing.sm }} />
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  title: { ...type.bodyStrong, color: colors.text, marginLeft: spacing.sm, flex: 1 },
  step: { flexDirection: 'row', alignItems: 'flex-start', marginTop: spacing.xs },
  num: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  numText: { fontSize: 12, lineHeight: 16, fontWeight: '800', color: colors.primaryText },
  line: { ...type.body, color: colors.text, flex: 1, marginLeft: spacing.sm },
  note: { ...type.small, color: colors.muted, marginTop: spacing.xs },
  empty: { ...type.body, color: colors.muted },
});
