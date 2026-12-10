// Students: live "Safe" and "Not yet" lists for the active alert, with search.
// Only synced check-ins appear here (a tap saved on a phone is not counted yet).
import { useCallback, useMemo, useState } from 'react';
import { View, Text, Pressable, FlatList, StyleSheet } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useStaff } from './StaffData';
import { getHeadcount } from './headcount';
import { hhmm, tsMs } from '../time';
import { colors, spacing, radius, type, MIN_TOUCH, webCursor } from '../theme';
import { Chip, EmptyState, Loading, TextField, IconTile, ListItem } from '../ui';

export default function StudentsTab() {
  const { alert, students, checkins, headcountLive } = useStaff();
  const [tab, setTab] = useState('notYet'); // notYet | safe
  const [search, setSearch] = useState('');

  const { reported: safe, awaiting: notYet } = useMemo(
    () => getHeadcount(students, checkins, alert?.id),
    [alert?.id, students, checkins]
  );

  const noAlert = !alert;
  const q = search.trim().toLowerCase();
  // Search + sort, recalculated only when something it depends on changes.
  const list = useMemo(() => {
    const base = noAlert ? [...(students || [])].sort((a, b) => String(a.studentId).localeCompare(String(b.studentId))) : tab === 'safe' ? safe : notYet;
    return q ? base.filter((s) => String(s.studentId).toLowerCase().includes(q)) : base;
  }, [noAlert, students, tab, safe, notYet, q]);

  const renderItem = useCallback(
    ({ item, index }) => {
      const c = item.checkin;
      return (
        <ListItem
          last={index === list.length - 1}
          leading={
            <IconTile
              icon={c ? 'check-circle' : 'clock-outline'}
              round
              bg={c ? colors.successSoft : noAlert ? '#E9EDF5' : colors.warningSoft}
              fg={c ? colors.successText : noAlert ? colors.muted : colors.warningText}
            />
          }
          title={String(item.studentId)}
          subtitle={
            c
              ? `Tapped ${hhmm(c.tappedAt)}, synced ${tsMs(c.syncedAt) ? hhmm(tsMs(c.syncedAt)) : '...'}`
              : !noAlert
              ? 'Waiting for check-in'
              : undefined
          }
        />
      );
    },
    [list.length, noAlert]
  );

  if (students === null) return <Loading text="Loading students..." />;

  return (
    <View style={styles.page}>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={styles.title}>Student roster</Text>
        {noAlert ? (
          <Chip icon="information-outline" text="No active check-in" tone="info" />
        ) : (
          <View style={styles.segments}>
            <Segment label={`Awaiting (${notYet.length})`} icon="clock-outline" on={tab === 'notYet'} onPress={() => setTab('notYet')} />
            <Segment label={`Reported (${safe.length})`} icon="check-circle" on={tab === 'safe'} onPress={() => setTab('safe')} />
          </View>
        )}
        <TextField
          icon="magnify"
          value={search}
          onChangeText={setSearch}
          placeholder="Search student ID"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={32}
          style={{ marginTop: spacing.md }}
        />
        {!noAlert ? <Text style={styles.note}>{headcountLive ? 'Synced self-reports · Verify attendance in person.' : 'Waiting for live check-ins. Counts may be incomplete.'}</Text> : null}
      </View>

      <FlatList
        data={list}
        keyExtractor={(s) => s.uid}
        style={styles.listWrap}
        contentContainerStyle={styles.listContent}
        initialNumToRender={14}
        windowSize={7}
        keyboardShouldPersistTaps="handled"
        renderItem={renderItem}
        ListEmptyComponent={
          <EmptyState
            icon="account-search-outline"
            title={!noAlert && tab === 'notYet' && !q && headcountLive && safe.length ? 'Everyone has reported in' : 'No students to show'}
            text={q ? 'Try a different ID.' : undefined}
          />
        }
      />
    </View>
  );
}

function Segment({ label, icon, on, onPress }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => [styles.seg, on && styles.segOn, webCursor, pressed && { opacity: 0.85 }]}
    >
      <Icon name={icon} size={20} color={on ? '#fff' : colors.primaryText} />
      <Text style={[styles.segText, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  top: { padding: spacing.lg, paddingBottom: spacing.sm },
  title: { ...type.title, color: colors.text, marginBottom: spacing.md },
  segments: { flexDirection: 'row', backgroundColor: colors.primarySoft, borderRadius: radius.lg, padding: spacing.xs },
  seg: {
    flex: 1, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.md, paddingHorizontal: spacing.sm,
  },
  segOn: { backgroundColor: colors.primary },
  segText: { ...type.bodyStrong, color: colors.primaryText, marginLeft: spacing.xs, flexShrink: 1 },
  note: { ...type.small, color: colors.muted, marginTop: spacing.sm },
  listWrap: { flex: 1 },
  listContent: {
    backgroundColor: colors.surface, marginHorizontal: spacing.lg, marginBottom: spacing.lg, borderRadius: radius.lg,
    paddingHorizontal: spacing.lg, flexGrow: 0,
  },
});
