// USGS event reports can inform a decision to open a school check-in.
// It only SUGGESTS. Staff press the button; nothing is ever sent automatically.
// Thresholds come from shared/rules.json (placeholders until DRRM approves).
import { useCallback, useEffect, useState } from 'react';
import { Linking, View, Text, StyleSheet } from 'react-native';
import rules from '../../../shared/rules.json';
import school from '../../../shared/school.json';
import { earthquakeSuggestions } from './logic';
import { useStaff } from './StaffData';
import { hhmm } from '../time';
import { colors, spacing, type, tabular } from '../theme';
import { Screen, Card, SectionTitle, AppButton, Chip, EmptyState, Loading, Banner } from '../ui';

const USGS_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson';
const PHIVOLCS_URL = 'https://earthquake.phivolcs.dost.gov.ph/';
const REFRESH_MS = 5 * 60 * 1000;

// Level shown with an icon AND a word (never color alone).
const LEVEL = {
  red: { icon: 'alert-octagon', tone: 'danger' },
  orange: { icon: 'alert', tone: 'orange' },
  yellow: { icon: 'alert-circle-outline', tone: 'warning' },
};

// fetch with a time limit, so a bad connection does not hang forever.
async function getJson(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export default function SuggestionsTab({ navigation }) {
  const { alert, requestSend } = useStaff();
  const [quakes, setQuakes] = useState(null); // null = not loaded yet
  const [quakeErr, setQuakeErr] = useState('');
  const [updated, setUpdated] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [linkError, setLinkError] = useState(false);

  const load = useCallback(async () => {
    const fetchedAt = new Date().toISOString();
    try {
      const report = await getJson(USGS_URL);
      setQuakes(earthquakeSuggestions(report, school, rules, fetchedAt));
      setQuakeErr('');
      setUpdated(Date.now());
    } catch {
      setQuakeErr('USGS feed unavailable. Previously loaded reports may be out of date.');
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <Text accessibilityRole="header" style={styles.title}>Earthquake reports</Text>
      <Text style={styles.intro}>Review reported events before sending a school alert.</Text>

      <Card>
        <SectionTitle icon="earth">USGS events near campus</SectionTitle>
        {quakeErr ? <Banner tone="danger" text={quakeErr} onRetry={load} /> : null}
        {quakes === null && !quakeErr ? <Loading text="Loading..." /> : null}
        {quakes && quakes.length === 0 ? (
          <EmptyState icon="check-circle-outline" title="No suggestions right now" text="Nothing in the feed matches the alert rules." />
        ) : null}
        {quakes &&
          quakes.map((q) => {
            const lv = LEVEL[q.level] || LEVEL.yellow;
            return (
              <View key={q.suggestion.eventId} style={styles.suggest}>
                <Chip icon={lv.icon} text={`${String(q.level).toUpperCase()} level`} tone={lv.tone} />
                <Text style={[styles.quake, tabular]}>
                  M{q.suggestion.magnitude.toFixed(1)} earthquake, {q.suggestion.distanceKm} km away,{' '}
                  {hhmm(Date.parse(q.suggestion.eventTime))}
                </Text>
                <Text style={styles.note} numberOfLines={2}>{q.place}</Text>
                <AppButton
                  title="Start earthquake check-in"
                  icon="bell-alert"
                  variant="danger"
                  disabled={!!alert || Boolean(quakeErr)}
                  onPress={() => requestSend('earthquake', 'suggestion', q.suggestion)}
                  style={{ marginTop: spacing.md }}
                />
                {alert ? <Text style={styles.note}>An alert is already active.</Text> : null}
              </View>
            );
          })}
        {updated ? <Text style={styles.note}>USGS · Checked {hhmm(updated)}</Text> : null}
      </Card>

      <AppButton title="PHIVOLCS earthquake bulletins" icon="open-in-new" variant="soft"
        onPress={() => {
          setLinkError(false);
          Linking.openURL(PHIVOLCS_URL).catch(() => setLinkError(true));
        }}
      />
      <AppButton title="Weather reports" icon="weather-partly-rainy" variant="ghost" onPress={() => navigation.navigate('Weather')} />
      {linkError ? <Banner tone="warning" text="Could not open PHIVOLCS. Try again when connected." /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.display, color: colors.text },
  intro: { ...type.body, color: colors.muted, marginBottom: spacing.xl },
  suggest: { paddingVertical: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  quake: { ...type.heading, color: colors.text, marginTop: spacing.sm },
  note: { ...type.small, color: colors.muted, marginTop: spacing.xs },
});
