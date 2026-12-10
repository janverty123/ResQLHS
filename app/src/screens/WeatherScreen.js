import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import school from '../../../shared/school.json';
import { readCycloneStatus, readDailyForecast } from '../weather';
import { colors, spacing, type, tabular } from '../theme';
import { AppButton, Banner, Card, Loading, Screen, SectionTitle } from '../ui';

const FORECAST = 'https://api.open-meteo.com/v1/forecast' +
  `?latitude=${school.latitude}&longitude=${school.longitude}` +
  '&daily=precipitation_probability_max,precipitation_sum&forecast_days=5&timezone=Asia%2FManila';
const ADVISORIES = 'https://bagong.pagasa.dost.gov.ph/tropical-cyclone-advisory-iframe';
const CYCLONE_OUTLOOK = 'https://www.pagasa.dost.gov.ph/tropical-cyclone/tc-threat-potential-forecast';
const REGIONAL_OUTLOOK = 'https://www.pagasa.dost.gov.ph/regional-forecast/ncrprsd';
const dayLabel = new Intl.DateTimeFormat('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const checkedLabel = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' });

async function fetchReport(url, format, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Weather report unavailable');
  return format === 'json' ? response.json() : response.text();
}

export default function WeatherScreen() {
  const [report, setReport] = useState(null);
  const [cyclone, setCyclone] = useState(null);
  const [rainStale, setRainStale] = useState(false);
  const [refreshing, setRefreshing] = useState(true);
  const [linkError, setLinkError] = useState('');
  const activeRequest = useRef(null);

  const refresh = useCallback(async () => {
    activeRequest.current?.abort();
    const request = new AbortController();
    activeRequest.current = request;
    setRefreshing(true);
    const timer = setTimeout(() => request.abort(), 10000);
    const [rain, pagasa] = await Promise.allSettled([
      fetchReport(FORECAST, 'json', request.signal),
      fetchReport(ADVISORIES, 'text', request.signal),
    ]);
    clearTimeout(timer);
    if (activeRequest.current !== request) return;
    const checkedAt = Date.now();
    const days = rain.status === 'fulfilled' ? readDailyForecast(rain.value) : [];
    if (days.length) setReport({ days, checkedAt });
    setRainStale(!days.length);
    setCyclone(pagasa.status === 'fulfilled' ? { status: readCycloneStatus(pagasa.value), checkedAt } : null);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    refresh();
    return () => {
      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, [refresh]);

  async function openSource(url) {
    setLinkError('');
    try {
      await Linking.openURL(url);
    } catch {
      setLinkError('Could not open the source. Try again when connected.');
    }
  }

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <Text accessibilityRole="header" style={styles.title}>Weather reports</Text>
      <Text style={styles.intro}>Lagro High School · Quezon City</Text>

      <Card>
        <SectionTitle icon="weather-pouring">Five-day rain outlook</SectionTitle>
        {refreshing && !report ? <Loading text="Checking the forecast…" /> : null}
        {rainStale ? <Banner tone="warning" text={report ? 'Refresh failed. Showing the last forecast loaded.' : 'Rain forecast unavailable. Try again when connected.'} /> : null}
        {report ? <>
          <View style={styles.columns}>
            <Text style={[styles.column, styles.day]}>Day</Text>
            <Text style={styles.column}>Peak chance</Text>
            <Text style={styles.column}>Daily total</Text>
          </View>
          {report.days.map(({ date, chance, millimetres }) => (
            <View key={date} style={styles.row}>
              <Text style={[styles.value, styles.day]}>{dayLabel.format(new Date(`${date}T00:00:00Z`))}</Text>
              <Text style={styles.value}>{chance === null ? '—' : `${chance}%`}</Text>
              <Text style={styles.value}>{millimetres === null ? '—' : `${millimetres.toFixed(1)} mm`}</Text>
            </View>
          ))}
          <Text style={styles.source}>Open-Meteo · Checked {checkedLabel.format(report.checkedAt)} PHT</Text>
        </> : null}
        <AppButton title="PAGASA NCR forecast" icon="open-in-new" variant="ghost" onPress={() => openSource(REGIONAL_OUTLOOK)} />
      </Card>

      <Card>
        <SectionTitle icon="weather-hurricane">Tropical cyclone outlook</SectionTitle>
        <Text style={styles.body}>
          {cyclone?.status === 'none'
            ? 'PAGASA lists no active tropical cyclone outside the Philippine Area of Responsibility.'
            : 'See PAGASA’s latest advisory for cyclones it is tracking outside the Philippine Area of Responsibility.'}
        </Text>
        {cyclone?.status === 'none' ? <Text style={styles.source}>PAGASA · Checked {checkedLabel.format(cyclone.checkedAt)} PHT</Text> : null}
        <AppButton title="Open PAGASA advisory" icon="open-in-new" variant="soft" onPress={() => openSource(ADVISORIES)} />
        <AppButton title="Open two-week cyclone outlook" icon="open-in-new" variant="ghost" onPress={() => openSource(CYCLONE_OUTLOOK)} />
      </Card>

      <Text style={styles.source}>Weather reports are for information. School alerts come from authorized staff.</Text>
      {linkError ? <Banner tone="warning" text={linkError} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.display, color: colors.text },
  intro: { ...type.body, color: colors.muted, marginBottom: spacing.xl },
  columns: { flexDirection: 'row', gap: spacing.sm, paddingBottom: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center', minHeight: 42, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  column: { ...type.caption, color: colors.muted, flex: 1, textAlign: 'right' },
  day: { flex: 1.25, textAlign: 'left' },
  value: { ...type.small, ...tabular, flex: 1, textAlign: 'right', color: colors.text },
  body: { ...type.body, color: colors.text, marginBottom: spacing.md },
  source: { ...type.small, color: colors.muted, marginVertical: spacing.sm },
});
